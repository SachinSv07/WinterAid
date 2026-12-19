
import json
import os
import httpx
import boto3

from datetime import datetime
from zoneinfo import ZoneInfo
from botocore.exceptions import ClientError

API_BASE_URL = "https://rfozojdan3.execute-api.ap-southeast-2.amazonaws.com"
TABLE_NAME = "WinterAid_Alerts"
AWS_REGION = "ap-southeast-2"

INDIA_TZ = ZoneInfo("Asia/Kolkata")


def now():
    return datetime.now(INDIA_TZ).isoformat()


# AWS DynamoDB connection
if os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
    # Lambda automatically uses its execution role.
    dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
else:
    # Local development uses the AWS CLI profile.
    session = boto3.Session(profile_name="winteraid")
    dynamodb = session.resource("dynamodb", region_name=AWS_REGION)

alerts_table = dynamodb.Table(TABLE_NAME)


def fetch_data(endpoint, collection):
    url = f"{API_BASE_URL}/{endpoint}"

    try:
        response = httpx.get(url, timeout=15)
        response.raise_for_status()

        data = response.json()

        if not data.get("success"):
            raise RuntimeError(f"API failure: {endpoint}")

        records = data.get(collection, [])

        if not isinstance(records, list):
            raise ValueError(f"Invalid response: {endpoint}")

        return records

    except Exception as error:
        raise RuntimeError(
            f"Could not fetch {endpoint}: {error}"
        ) from error


def create_alert(alert_type, severity, record_id, message):
    timestamp = now()

    return {
        "alertId": f"{alert_type}:{record_id}",
        "alertType": alert_type,
        "severity": severity,
        "relatedRecordId": record_id,
        "message": message,
        "status": "Active",
        "createdAt": timestamp,
        "updatedAt": timestamp
    }


# -------------------------------
# ALERT DETECTION RULES
# -------------------------------

def check_low_inventory(inventory):
    alerts = []

    for item in inventory:
        available = int(item.get("available", 0))
        threshold = int(item.get("lowStockThreshold", 0))
        name = item.get("item", "Unknown")

        if threshold > 0 and available < threshold:
            severity = (
                "Critical"
                if available <= threshold * 0.25
                else "High"
            )

            alerts.append(
                create_alert(
                    "LOW_STOCK",
                    severity,
                    name,
                    f"{name} inventory is low. Only {available} units "
                    f"are available, below the threshold of {threshold}."
                )
            )

    return alerts


def check_urgent_requests(requests):
    alerts = []

    for request in requests:
        priority = request.get("priority", "").strip()
        status = request.get("status", "").strip()

        if priority not in ("Critical", "High"):
            continue

        if status in ("Fulfilled", "Closed"):
            continue

        requested = int(request.get("qtyRequested", 0))
        fulfilled = int(request.get("qtyFulfilled", 0))
        outstanding = max(0, requested - fulfilled)

        if outstanding <= 0:
            continue

        request_id = (
            request.get("requestId")
            or request.get("id")
            or "Unknown"
        )

        alerts.append(
            create_alert(
                "URGENT_REQUEST",
                priority,
                request_id,
                f"{priority} priority request {request_id} still needs "
                f"{outstanding} units of {request.get('item', 'an item')}."
            )
        )

    return alerts


def check_unassigned_deliveries(deliveries):
    alerts = []

    for delivery in deliveries:
        if delivery.get("status") != "Awaiting Assignment":
            continue

        delivery_id = (
            delivery.get("deliveryId")
            or delivery.get("id")
            or "Unknown"
        )

        alerts.append(
            create_alert(
                "UNASSIGNED_DELIVERY",
                "Medium",
                delivery_id,
                f"Delivery {delivery_id} is awaiting volunteer assignment. "
                f"Scheduled date: {delivery.get('scheduledDate', 'Unknown')}."
            )
        )

    return alerts


def check_overdue_deliveries(deliveries):
    alerts = []
    today = datetime.now(INDIA_TZ).date()

    for delivery in deliveries:
        if delivery.get("status") == "Completed":
            continue

        scheduled_date = delivery.get("scheduledDate")

        if not scheduled_date:
            continue

        try:
            due_date = datetime.strptime(
                scheduled_date, "%Y-%m-%d"
            ).date()
        except ValueError:
            continue

        if due_date >= today:
            continue

        delivery_id = (
            delivery.get("deliveryId")
            or delivery.get("id")
            or "Unknown"
        )

        days_overdue = (today - due_date).days

        alerts.append(
            create_alert(
                "OVERDUE_DELIVERY",
                "High",
                delivery_id,
                f"Delivery {delivery_id} is {days_overdue} day(s) "
                f"overdue. Current status: {delivery.get('status')}."
            )
        )

    return alerts


# -------------------------------
# DYNAMODB ALERT SYNCHRONIZATION
# -------------------------------

def sync_alerts(detected_alerts):
    detected_ids = {
        alert["alertId"] for alert in detected_alerts
    }

    created = 0
    updated = 0
    resolved = 0

    # Create or update detected alerts.
    for alert in detected_alerts:
        try:
            response = alerts_table.get_item(
                Key={"alertId": alert["alertId"]}
            )

            existing = response.get("Item")

            if existing:
                if existing.get("status") == "Active":
                    alerts_table.update_item(
                        Key={"alertId": alert["alertId"]},
                        UpdateExpression=(
                            "SET severity = :severity, "
                            "message = :message, "
                            "updatedAt = :updated"
                        ),
                        ExpressionAttributeValues={
                            ":severity": alert["severity"],
                            ":message": alert["message"],
                            ":updated": now()
                        }
                    )

                else:
                    # Reopen a previously resolved alert.
                    alerts_table.update_item(
                        Key={"alertId": alert["alertId"]},
                        UpdateExpression=(
                            "SET #status = :active, "
                            "severity = :severity, "
                            "message = :message, "
                            "updatedAt = :updated "
                            "REMOVE resolvedAt"
                        ),
                        ExpressionAttributeNames={
                            "#status": "status"
                        },
                        ExpressionAttributeValues={
                            ":active": "Active",
                            ":severity": alert["severity"],
                            ":message": alert["message"],
                            ":updated": now()
                        }
                    )

                updated += 1

            else:
                alerts_table.put_item(
                    Item=alert,
                    ConditionExpression="attribute_not_exists(alertId)"
                )
                created += 1

        except ClientError as error:
            if (
                error.response["Error"]["Code"]
                == "ConditionalCheckFailedException"
            ):
                continue

            raise

    # Fetch every active alert, including additional scan pages.
    scan_kwargs = {
        "FilterExpression": "#status = :active",
        "ExpressionAttributeNames": {
            "#status": "status"
        },
        "ExpressionAttributeValues": {
            ":active": "Active"
        }
    }

    active_alerts = []

    while True:
        response = alerts_table.scan(**scan_kwargs)
        active_alerts.extend(response.get("Items", []))

        if "LastEvaluatedKey" not in response:
            break

        scan_kwargs["ExclusiveStartKey"] = response["LastEvaluatedKey"]

    # Resolve alerts that are no longer detected.
    for existing in active_alerts:
        alert_id = existing["alertId"]

        if alert_id not in detected_ids:
            alerts_table.update_item(
                Key={"alertId": alert_id},
                UpdateExpression=(
                    "SET #status = :resolved, "
                    "updatedAt = :updated, "
                    "resolvedAt = :resolvedAt"
                ),
                ExpressionAttributeNames={
                    "#status": "status"
                },
                ExpressionAttributeValues={
                    ":resolved": "Resolved",
                    ":updated": now(),
                    ":resolvedAt": now()
                }
            )

            resolved += 1

    return {
        "created": created,
        "updated": updated,
        "resolved": resolved
    }


# -------------------------------
# MAIN MONITORING PROCESS
# -------------------------------

def run_monitoring():
    print("\nWinterAid Monitoring Started")
    print("-" * 45)

    inventory = fetch_data("inventory", "inventory")
    requests = fetch_data("requests", "requests")
    deliveries = fetch_data("deliveries", "deliveries")

    alerts = []

    alerts.extend(check_low_inventory(inventory))
    alerts.extend(check_urgent_requests(requests))
    alerts.extend(check_unassigned_deliveries(deliveries))
    alerts.extend(check_overdue_deliveries(deliveries))

    print(f"Inventory: {len(inventory)}")
    print(f"Requests: {len(requests)}")
    print(f"Deliveries: {len(deliveries)}")
    print(f"Detected alerts: {len(alerts)}")

    result = sync_alerts(alerts)

    print("\nDynamoDB synchronization:")
    print(f"New alerts: {result['created']}")
    print(f"Updated alerts: {result['updated']}")
    print(f"Resolved alerts: {result['resolved']}")

    print("\nMonitoring Completed.")

    return alerts


# -------------------------------
# AWS LAMBDA ENTRY POINT
# -------------------------------

def lambda_handler(event, context):
    try:
        detected_alerts = run_monitoring()

        return {
            "statusCode": 200,
            "body": json.dumps({
                "success": True,
                "detectedAlerts": len(detected_alerts),
                "message": "Monitoring completed successfully."
            })
        }

    except Exception as error:
        print(f"Monitoring failed: {error}")

        return {
            "statusCode": 500,
            "body": json.dumps({
                "success": False,
                "message": str(error)
            })
        }


if __name__ == "__main__":
    run_monitoring()
