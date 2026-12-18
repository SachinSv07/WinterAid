
import json
import boto3
import uuid
import base64

from decimal import Decimal
from datetime import datetime, timezone
from botocore.exceptions import ClientError


# ============================================================
# AWS CONNECTIONS
# ============================================================

dynamodb = boto3.resource("dynamodb")
dynamodb_client = boto3.client("dynamodb")

shelters_table = dynamodb.Table("WinterAid_Shelters")
requests_table = dynamodb.Table("WinterAid_Requests")
donations_table = dynamodb.Table("WinterAid_Donations")
inventory_table = dynamodb.Table("WinterAid_Inventory")
volunteers_table = dynamodb.Table("WinterAid_Volunteers")
deliveries_table = dynamodb.Table("WinterAid_Deliveries")


# ============================================================
# CONSTANTS
# ============================================================

ALLOWED_ITEMS = [
    "Blankets",
    "Winter Jackets",
    "Food Kits",
    "Medical Kits",
    "Sleeping Bags"
]

ALLOWED_PRIORITIES = [
    "Critical",
    "High",
    "Medium",
    "Low"
]

ALLOWED_SHELTER_STATUSES = [
    "Active",
    "At Capacity",
    "Closed"
]

ALLOWED_DELIVERY_STATUSES = [
    "Awaiting Assignment",
    "Assigned",
    "In Progress",
    "Completed",
    "Delayed"
]


# ============================================================
# COMMON HELPERS
# ============================================================

def decimal_to_number(value):
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)

    raise TypeError


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "http://localhost:5173",
            "Access-Control-Allow-Headers": "content-type,authorization",
            "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS"
        },
        "body": json.dumps(body, default=decimal_to_number)
    }


def parse_body(event):
    body = event.get("body")

    if not body:
        return None

    if event.get("isBase64Encoded"):
        body = base64.b64decode(body).decode("utf-8")

    return json.loads(body)


def get_all_items(table):
    result = table.scan()
    items = result.get("Items", [])

    while "LastEvaluatedKey" in result:
        result = table.scan(
            ExclusiveStartKey=result["LastEvaluatedKey"]
        )
        items.extend(result.get("Items", []))

    return items


def valid_positive_integer(value):
    if isinstance(value, bool):
        return False

    if isinstance(value, float) and not value.is_integer():
        return False

    try:
        return int(value) > 0 and str(value).strip() == str(int(value))
    except (ValueError, TypeError):
        return False


def now_iso():
    return datetime.now(timezone.utc).isoformat()


# ============================================================
# SHELTERS
# ============================================================

def get_shelters():
    shelters = get_all_items(shelters_table)

    return response(200, {
        "success": True,
        "count": len(shelters),
        "shelters": shelters
    })


def create_shelter(event):
    try:
        data = parse_body(event)

        if data is None:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        required_fields = [
            "name",
            "location",
            "peopleSupported",
            "status",
            "priority",
            "contactPhone",
            "contactEmail"
        ]

        missing = [
            field for field in required_fields
            if data.get(field) is None
            or str(data.get(field)).strip() == ""
        ]

        if missing:
            return response(400, {
                "success": False,
                "error": f"Missing fields: {', '.join(missing)}"
            })

        name = str(data["name"]).strip()
        location = str(data["location"]).strip()

        if not valid_positive_integer(data["peopleSupported"]):
            return response(400, {
                "success": False,
                "error": "People supported must be a positive whole number"
            })

        people = int(data["peopleSupported"])

        if data["status"] not in ALLOWED_SHELTER_STATUSES:
            return response(400, {
                "success": False,
                "error": "Invalid shelter status"
            })

        if data["priority"] not in ALLOWED_PRIORITIES:
            return response(400, {
                "success": False,
                "error": "Invalid shelter priority"
            })

        shelter_id = f"S-{uuid.uuid4().hex[:8].upper()}"

        shelter = {
            "shelterId": shelter_id,
            "id": shelter_id,
            "name": name,
            "location": location,
            "peopleSupported": people,
            "status": data["status"],
            "priority": data["priority"],
            "contactName": str(
                data.get("contactName") or "Not provided"
            ).strip(),
            "contactPhone": str(data["contactPhone"]).strip(),
            "contactEmail": str(data["contactEmail"]).strip(),
            "lastUpdated": now_iso()
        }

        shelters_table.put_item(
            Item=shelter,
            ConditionExpression="attribute_not_exists(shelterId)"
        )

        return response(201, {
            "success": True,
            "message": "Shelter created successfully",
            "shelter": shelter
        })

    except (ValueError, TypeError):
        return response(400, {
            "success": False,
            "error": "People supported must be a valid whole number"
        })

    except ClientError as error:
        print(f"DynamoDB error: {error}")

        return response(500, {
            "success": False,
            "error": "Unable to save shelter"
        })

    except Exception as error:
        print(f"Unexpected error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


# ============================================================
# REQUESTS
# ============================================================

def get_requests():
    requests = get_all_items(requests_table)

    return response(200, {
        "success": True,
        "count": len(requests),
        "requests": requests
    })


def create_request(event):
    try:
        data = parse_body(event)

        if data is None:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        required_fields = [
            "shelterId",
            "item",
            "qtyRequested",
            "priority"
        ]

        missing = [
            field for field in required_fields
            if data.get(field) is None
            or str(data.get(field)).strip() == ""
        ]

        if missing:
            return response(400, {
                "success": False,
                "error": f"Missing fields: {', '.join(missing)}"
            })

        shelter_id = str(data["shelterId"]).strip()

        shelter_result = shelters_table.get_item(
            Key={"shelterId": shelter_id}
        )

        if "Item" not in shelter_result:
            return response(404, {
                "success": False,
                "error": "Shelter not found"
            })

        item = str(data["item"]).strip()

        if item not in ALLOWED_ITEMS:
            return response(400, {
                "success": False,
                "error": "Invalid request item"
            })

        quantity = data["qtyRequested"]

        if not valid_positive_integer(quantity):
            return response(400, {
                "success": False,
                "error": "Quantity must be a positive whole number"
            })

        quantity = int(quantity)

        priority = str(data["priority"]).strip()

        if priority not in ALLOWED_PRIORITIES:
            return response(400, {
                "success": False,
                "error": "Invalid request priority"
            })

        request_id = f"R-{uuid.uuid4().hex[:8].upper()}"

        request_item = {
            "requestId": request_id,
            "id": request_id,
            "shelterId": shelter_id,
            "item": item,
            "qtyRequested": quantity,
            "qtyAllocated": 0,
            "qtyFulfilled": 0,
            "priority": priority,
            "date": datetime.now(timezone.utc).date().isoformat(),
            "status": "Pending",
            "notes": str(data.get("notes") or "").strip()
        }

        requests_table.put_item(
            Item=request_item,
            ConditionExpression="attribute_not_exists(requestId)"
        )

        return response(201, {
            "success": True,
            "message": "Request created successfully",
            "request": request_item
        })

    except (ValueError, TypeError):
        return response(400, {
            "success": False,
            "error": "Quantity must be a valid whole number"
        })

    except ClientError as error:
        print(f"DynamoDB error: {error}")

        return response(500, {
            "success": False,
            "error": "Unable to save request"
        })

    except Exception as error:
        print(f"Unexpected error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


# ============================================================
# DONATIONS
# ============================================================

def get_donations():
    donations = get_all_items(donations_table)

    donations.sort(
        key=lambda donation: donation.get("date", ""),
        reverse=True
    )

    return response(200, {
        "success": True,
        "count": len(donations),
        "donations": donations
    })


def create_donation(event):
    try:
        data = parse_body(event)

        if not data:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        required = [
            "volunteerId",
            "item",
            "qty",
            "location"
        ]

        missing = [
            field for field in required
            if data.get(field) is None
            or str(data.get(field)).strip() == ""
        ]

        if missing:
            return response(400, {
                "success": False,
                "error": f"Missing fields: {', '.join(missing)}"
            })

        volunteer_id = str(data["volunteerId"]).strip()
        item = str(data["item"]).strip()
        location = str(data["location"]).strip()

        if item not in ALLOWED_ITEMS:
            return response(400, {
                "success": False,
                "error": "Invalid donation item"
            })

        if not valid_positive_integer(data["qty"]):
            return response(400, {
                "success": False,
                "error": "Quantity must be a positive whole number"
            })

        quantity = int(data["qty"])

        volunteer_result = volunteers_table.get_item(
            Key={"volunteerId": volunteer_id}
        )

        if "Item" not in volunteer_result:
            return response(404, {
                "success": False,
                "error": "Volunteer not found"
            })

        donation_id = f"D-{uuid.uuid4().hex[:8].upper()}"

        donation = {
            "donationId": donation_id,
            "id": donation_id,
            "volunteerId": volunteer_id,
            "item": item,
            "qty": quantity,
            "location": location,
            "date": datetime.now(timezone.utc).date().isoformat(),
            "verification": "Pending",
            "notes": str(data.get("notes") or "").strip()
        }

        donations_table.put_item(
            Item=donation,
            ConditionExpression="attribute_not_exists(donationId)"
        )

        return response(201, {
            "success": True,
            "message": "Donation recorded and awaiting verification",
            "donation": donation
        })

    except (ValueError, TypeError):
        return response(400, {
            "success": False,
            "error": "Quantity must be a valid whole number"
        })

    except ClientError as error:
        print(f"DynamoDB error: {error}")

        return response(500, {
            "success": False,
            "error": "Unable to record donation"
        })

    except Exception as error:
        print(f"Unexpected error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


def verify_donation(event):
    try:
        data = parse_body(event)

        if not data:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        donation_id = str(
            data.get("donationId") or ""
        ).strip()

        verification = data.get("verification")

        if not donation_id:
            return response(400, {
                "success": False,
                "error": "Donation ID is required"
            })

        if verification != "Verified":
            return response(400, {
                "success": False,
                "error": "Only verification as Verified is supported"
            })

        result = donations_table.get_item(
            Key={"donationId": donation_id}
        )

        donation = result.get("Item")

        if not donation:
            return response(404, {
                "success": False,
                "error": "Donation not found"
            })

        if donation.get("verification") != "Pending":
            return response(409, {
                "success": False,
                "error": "Donation has already been verified"
            })

        item = donation["item"]
        quantity = int(donation["qty"])
        verified_at = now_iso()

        dynamodb_client.transact_write_items(
            TransactItems=[
                {
                    "Update": {
                        "TableName": "WinterAid_Donations",
                        "Key": {
                            "donationId": {
                                "S": donation_id
                            }
                        },
                        "UpdateExpression": (
                            "SET #verification = :verified, "
                            "#verifiedAt = :now"
                        ),
                        "ConditionExpression": (
                            "#verification = :pending"
                        ),
                        "ExpressionAttributeNames": {
                            "#verification": "verification",
                            "#verifiedAt": "verifiedAt"
                        },
                        "ExpressionAttributeValues": {
                            ":verified": {"S": "Verified"},
                            ":pending": {"S": "Pending"},
                            ":now": {"S": verified_at}
                        }
                    }
                },
                {
                    "Update": {
                        "TableName": "WinterAid_Inventory",
                        "Key": {
                            "item": {"S": item}
                        },
                        "UpdateExpression": (
                            "ADD #totalCollected :qty, "
                            "#available :qty"
                        ),
                        "ConditionExpression": (
                            "attribute_exists(#item)"
                        ),
                        "ExpressionAttributeNames": {
                            "#item": "item",
                            "#totalCollected": "totalCollected",
                            "#available": "available"
                        },
                        "ExpressionAttributeValues": {
                            ":qty": {"N": str(quantity)}
                        }
                    }
                }
            ]
        )

        donation["verification"] = "Verified"
        donation["verifiedAt"] = verified_at

        return response(200, {
            "success": True,
            "message": "Donation verified and inventory updated",
            "donation": donation
        })

    except ClientError as error:
        code = error.response.get(
            "Error", {}
        ).get("Code", "")

        print(f"DynamoDB verification error: {error}")

        if code == "TransactionCanceledException":
            return response(409, {
                "success": False,
                "error": (
                    "Verification could not be completed. "
                    "The donation may already be verified, "
                    "or its inventory record may be missing."
                )
            })

        return response(500, {
            "success": False,
            "error": "Unable to verify donation"
        })

    except Exception as error:
        print(f"Unexpected error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


# ============================================================
# INVENTORY
# ============================================================

def get_inventory():
    inventory = get_all_items(inventory_table)

    inventory.sort(
        key=lambda item: item.get("item", "")
    )

    return response(200, {
        "success": True,
        "count": len(inventory),
        "inventory": inventory
    })


# ============================================================
# DELIVERIES
# ============================================================

def get_deliveries():
    deliveries = get_all_items(deliveries_table)

    deliveries.sort(
        key=lambda delivery: delivery.get("scheduledDate", ""),
        reverse=True
    )

    return response(200, {
        "success": True,
        "count": len(deliveries),
        "deliveries": deliveries
    })


def create_delivery(event):
    try:
        data = parse_body(event)

        if not data:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        shelter_id = str(data.get("shelterId") or "").strip()
        items = data.get("items")
        scheduled_date = str(
            data.get("scheduledDate") or ""
        ).strip()

        if not shelter_id or not scheduled_date:
            return response(400, {
                "success": False,
                "error": "Shelter ID and scheduled date are required"
            })

        if not isinstance(items, list) or not items:
            return response(400, {
                "success": False,
                "error": "At least one delivery item is required"
            })

        shelter_result = shelters_table.get_item(
            Key={"shelterId": shelter_id}
        )

        if "Item" not in shelter_result:
            return response(404, {
                "success": False,
                "error": "Shelter not found"
            })

        validated_items = []

        for line in items:
            if not isinstance(line, dict):
                return response(400, {
                    "success": False,
                    "error": "Invalid delivery item"
                })

            item = str(line.get("item") or "").strip()
            qty = line.get("qty")

            if item not in ALLOWED_ITEMS:
                return response(400, {
                    "success": False,
                    "error": f"Invalid delivery item: {item}"
                })

            if not valid_positive_integer(qty):
                return response(400, {
                    "success": False,
                    "error": "Item quantity must be a positive whole number"
                })

            validated_items.append({
                "item": item,
                "qty": int(qty)
            })

        request_ids = data.get("requestIds") or []

        if not isinstance(request_ids, list):
            return response(400, {
                "success": False,
                "error": "Request IDs must be a list"
            })

        volunteer_id = str(
            data.get("volunteerId") or ""
        ).strip()

        if volunteer_id:
            volunteer_result = volunteers_table.get_item(
                Key={"volunteerId": volunteer_id}
            )

            if "Item" not in volunteer_result:
                return response(404, {
                    "success": False,
                    "error": "Volunteer not found"
                })

        delivery_id = f"DEL-{uuid.uuid4().hex[:8].upper()}"

        status = (
            "Assigned" if volunteer_id
            else "Awaiting Assignment"
        )

        delivery = {
            "deliveryId": delivery_id,
            "id": delivery_id,
            "shelterId": shelter_id,
            "volunteerId": volunteer_id,
            "items": validated_items,
            "scheduledDate": scheduled_date,
            "status": status,
            "requestIds": request_ids,
            "createdAt": now_iso()
        }

        if data.get("allocationId"):
            delivery["allocationId"] = str(
                data["allocationId"]
            )

        deliveries_table.put_item(
            Item=delivery,
            ConditionExpression="attribute_not_exists(deliveryId)"
        )

        return response(201, {
            "success": True,
            "message": "Delivery created successfully",
            "delivery": delivery
        })

    except ClientError as error:
        print(f"DynamoDB delivery error: {error}")

        return response(500, {
            "success": False,
            "error": "Unable to create delivery"
        })

    except Exception as error:
        print(f"Unexpected delivery error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


def update_delivery(event):
    try:
        data = parse_body(event)

        if not data:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        delivery_id = str(
            data.get("deliveryId") or ""
        ).strip()

        if not delivery_id:
            return response(400, {
                "success": False,
                "error": "Delivery ID is required"
            })

        result = deliveries_table.get_item(
            Key={"deliveryId": delivery_id}
        )

        delivery = result.get("Item")

        if not delivery:
            return response(404, {
                "success": False,
                "error": "Delivery not found"
            })

        updates = {}

        volunteer_id = data.get("volunteerId")
        status = data.get("status")

        if volunteer_id is not None:
            volunteer_id = str(volunteer_id).strip()

            if not volunteer_id:
                return response(400, {
                    "success": False,
                    "error": "Volunteer ID cannot be empty"
                })

            volunteer_result = volunteers_table.get_item(
                Key={"volunteerId": volunteer_id}
            )

            if "Item" not in volunteer_result:
                return response(404, {
                    "success": False,
                    "error": "Volunteer not found"
                })

            updates["volunteerId"] = volunteer_id

            if status is None:
                status = "Assigned"

        if status is not None:
            if status not in ALLOWED_DELIVERY_STATUSES:
                return response(400, {
                    "success": False,
                    "error": "Invalid delivery status"
                })

            if status in ["Assigned", "In Progress"] and not (
                volunteer_id or delivery.get("volunteerId")
            ):
                return response(400, {
                    "success": False,
                    "error": "Assign a volunteer before updating this status"
                })

            updates["status"] = status

        if not updates:
            return response(400, {
                "success": False,
                "error": "No valid delivery updates provided"
            })

        expression_parts = []
        names = {}
        values = {}

        for index, (field, value) in enumerate(updates.items()):
            name_key = f"#field{index}"
            value_key = f":value{index}"

            names[name_key] = field
            values[value_key] = value

            expression_parts.append(
                f"{name_key} = {value_key}"
            )

        names["#updatedAt"] = "updatedAt"
        values[":updatedAt"] = now_iso()

        expression_parts.append(
            "#updatedAt = :updatedAt"
        )

        update_result = deliveries_table.update_item(
            Key={"deliveryId": delivery_id},
            UpdateExpression="SET " + ", ".join(expression_parts),
            ExpressionAttributeNames=names,
            ExpressionAttributeValues=values,
            ConditionExpression="attribute_exists(deliveryId)",
            ReturnValues="ALL_NEW"
        )

        return response(200, {
            "success": True,
            "message": "Delivery updated successfully",
            "delivery": update_result["Attributes"]
        })

    except ClientError as error:
        print(f"DynamoDB delivery update error: {error}")

        return response(500, {
            "success": False,
            "error": "Unable to update delivery"
        })

    except Exception as error:
        print(f"Unexpected delivery error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


# ============================================================
# MAIN ROUTER
# ============================================================

def lambda_handler(event, context):
    try:
        method = (
            event.get("requestContext", {})
            .get("http", {})
            .get("method", "GET")
        )

        path = event.get("rawPath", "")

        # -------------------------
        # SHELTERS
        # -------------------------

        if path == "/shelters":

            if method == "GET":
                return get_shelters()

            if method == "POST":
                return create_shelter(event)

        # -------------------------
        # REQUESTS
        # -------------------------

        elif path == "/requests":

            if method == "GET":
                return get_requests()

            if method == "POST":
                return create_request(event)

        # -------------------------
        # DONATIONS
        # -------------------------

        elif path == "/donations":

            if method == "GET":
                return get_donations()

            if method == "POST":
                return create_donation(event)

            if method == "PATCH":
                return verify_donation(event)

        # -------------------------
        # INVENTORY
        # -------------------------

        elif path == "/inventory":

            if method == "GET":
                return get_inventory()

        # -------------------------
        # DELIVERIES
        # -------------------------

        elif path == "/deliveries":

            if method == "GET":
                return get_deliveries()

            if method == "POST":
                return create_delivery(event)

            if method == "PATCH":
                return update_delivery(event)

        return response(404, {
            "success": False,
            "error": "Route not found"
        })

    except Exception as error:
        print(f"Lambda error: {error}")

        return response(500, {
            "success": False,
            "error": "Internal server error"
        })
