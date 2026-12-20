
import json
import boto3
import uuid
import base64

from decimal import Decimal
from datetime import datetime, timezone
from boto3.dynamodb.types import TypeSerializer
from botocore.exceptions import ClientError


# ============================================================
# AWS CONNECTIONS
# ============================================================

dynamodb = boto3.resource("dynamodb")
dynamodb_client = boto3.client("dynamodb")
serializer = TypeSerializer()

shelters_table = dynamodb.Table("WinterAid_Shelters")
requests_table = dynamodb.Table("WinterAid_Requests")
donations_table = dynamodb.Table("WinterAid_Donations")
inventory_table = dynamodb.Table("WinterAid_Inventory")
volunteers_table = dynamodb.Table("WinterAid_Volunteers")
deliveries_table = dynamodb.Table("WinterAid_Deliveries")
alerts_table = dynamodb.Table("WinterAid_Alerts")
activity_table = dynamodb.Table("WinterAid_Activity")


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

ALLOWED_PRIORITIES = ["Critical", "High", "Medium", "Low"]

ALLOWED_SHELTER_STATUSES = ["Active", "At Capacity", "Closed"]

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

def record_activity(activity_type, actor, description, related_record_id=None):
    """
    Record a successful operation in the persistent DynamoDB activity log.

    Activity logging is best-effort: a logging failure must not undo
    or fail an operation that has already succeeded.
    """
    try:
        activity_id = str(uuid.uuid4())
        timestamp = now_iso()

        activity = {
            "activityId": activity_id,
            "id": activity_id,
            "type": activity_type,
            "actor": actor or "System",
            "description": description,
            "timestamp": timestamp,
        }

        if related_record_id:
            activity["relatedRecordId"] = related_record_id

        activity_table.put_item(Item=activity)

        print(f"Activity recorded: {description}")

    except Exception as error:
        print(f"Activity logging failed: {error}")

def serialize_map(data):
    return {
        key: serializer.serialize(value)
        for key, value in data.items()
    }


def get_error_code(error):
    return error.response.get("Error", {}).get("Code", "")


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
            "name", "location", "peopleSupported",
            "status", "priority", "contactPhone", "contactEmail"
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

        if not valid_positive_integer(data["peopleSupported"]):
            return response(400, {
                "success": False,
                "error": "People supported must be a positive whole number"
            })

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
            "name": str(data["name"]).strip(),
            "location": str(data["location"]).strip(),
            "peopleSupported": int(data["peopleSupported"]),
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

        record_activity(
            "System",
            "Coordinator",
            f"Created shelter: {shelter['name']}",
            shelter_id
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
        print(f"Shelter DynamoDB error: {error}")
        return response(500, {
            "success": False,
            "error": "Unable to save shelter"
        })

    except Exception as error:
        print(f"Unexpected shelter error: {error}")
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
            "shelterId", "item", "qtyRequested", "priority"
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

        if not valid_positive_integer(data["qtyRequested"]):
            return response(400, {
                "success": False,
                "error": "Quantity must be a positive whole number"
            })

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
            "qtyRequested": int(data["qtyRequested"]),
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

        record_activity(
            "Request",
            "Coordinator",
            f"Created {priority} priority request for "
            f"{request_item['qtyRequested']} {item}",
            request_id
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
        print(f"Request DynamoDB error: {error}")
        return response(500, {
            "success": False,
            "error": "Unable to save request"
        })

    except Exception as error:
        print(f"Unexpected request error: {error}")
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

        required = ["volunteerId", "item", "qty", "location"]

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

        volunteer_result = volunteers_table.get_item(
            Key={"volunteerId": volunteer_id}
        )

        if "Item" not in volunteer_result:
            return response(404, {
                "success": False,
                "error": "Volunteer not found"
            })

        volunteer_name = volunteer_result["Item"].get("name", volunteer_id)

        donation_id = f"D-{uuid.uuid4().hex[:8].upper()}"

        donation = {
            "donationId": donation_id,
            "id": donation_id,
            "volunteerId": volunteer_id,
            "item": item,
            "qty": int(data["qty"]),
            "location": location,
            "date": datetime.now(timezone.utc).date().isoformat(),
            "verification": "Pending",
            "notes": str(data.get("notes") or "").strip()
        }

        donations_table.put_item(
            Item=donation,
            ConditionExpression="attribute_not_exists(donationId)"
        )

        record_activity(
            "Donation",
            volunteer_name,
            f"Recorded donation of {donation['qty']} {item}",
            donation_id
        )

        return response(201, {
            "success": True,
            "message": "Donation recorded and awaiting verification",
            "donation": donation
        })

    except ClientError as error:
        print(f"Donation DynamoDB error: {error}")
        return response(500, {
            "success": False,
            "error": "Unable to record donation"
        })

    except Exception as error:
        print(f"Unexpected donation error: {error}")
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

        donation_id = str(data.get("donationId") or "").strip()

        if not donation_id:
            return response(400, {
                "success": False,
                "error": "Donation ID is required"
            })

        if data.get("verification") != "Verified":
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
                        "Key": serialize_map({
                            "donationId": donation_id
                        }),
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
                        "ExpressionAttributeValues": serialize_map({
                            ":verified": "Verified",
                            ":pending": "Pending",
                            ":now": verified_at
                        })
                    }
                },
                {
                    "Update": {
                        "TableName": "WinterAid_Inventory",
                        "Key": serialize_map({"item": item}),
                        "UpdateExpression": (
                            "ADD #totalCollected :qty, #available :qty"
                        ),
                        "ConditionExpression": "attribute_exists(#item)",
                        "ExpressionAttributeNames": {
                            "#item": "item",
                            "#totalCollected": "totalCollected",
                            "#available": "available"
                        },
                        "ExpressionAttributeValues": serialize_map({
                            ":qty": quantity
                        })
                    }
                }
            ]
        )

        donation["verification"] = "Verified"
        donation["verifiedAt"] = verified_at

        record_activity(
            "Donation",
            "Coordinator",
            f"Verified donation of {quantity} {item}",
            donation_id
        )

        return response(200, {
            "success": True,
            "message": "Donation verified and inventory updated",
            "donation": donation
        })

    except ClientError as error:
        print(f"DynamoDB verification error: {error}")

        if get_error_code(error) == "TransactionCanceledException":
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
        print(f"Unexpected verification error: {error}")
        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


# ============================================================
# INVENTORY
# ============================================================

def get_inventory():
    inventory = get_all_items(inventory_table)

    inventory.sort(key=lambda item: item.get("item", ""))

    return response(200, {
        "success": True,
        "count": len(inventory),
        "inventory": inventory
    })


# ============================================================
# DELIVERY HELPERS
# ============================================================

def aggregate_delivery_items(items):
    totals = {}

    for line in items:
        item = line["item"]
        totals[item] = totals.get(item, 0) + int(line["qty"])

    return totals


def request_status_after_allocation(request_item, new_allocated):
    requested = int(request_item.get("qtyRequested", 0))

    if new_allocated >= requested:
        return "Approved"

    return "Partially Fulfilled"


def request_status_after_fulfilment(request_item, new_fulfilled):
    requested = int(request_item.get("qtyRequested", 0))

    if new_fulfilled >= requested:
        return "Fulfilled"

    return "Partially Fulfilled"


def build_request_allocations(shelter_id, request_ids, item_totals):
    """
    Distributes delivery quantities across linked requests.

    A delivery quantity is assigned to requests in requestIds order.
    Any excess quantity remains unlinked to a shelter request.
    """

    allocations = []
    request_updates = []
    remaining_by_item = dict(item_totals)

    seen = set()

    for request_id in request_ids:
        request_id = str(request_id).strip()

        if not request_id or request_id in seen:
            continue

        seen.add(request_id)

        result = requests_table.get_item(
            Key={"requestId": request_id}
        )

        request_item = result.get("Item")

        if not request_item:
            raise ValueError(f"Request not found: {request_id}")

        if request_item.get("shelterId") != shelter_id:
            raise ValueError(
                f"Request {request_id} does not belong to this shelter"
            )

        item = request_item.get("item")
        remaining_delivery = remaining_by_item.get(item, 0)

        if remaining_delivery <= 0:
            continue

        requested = int(request_item.get("qtyRequested", 0))
        allocated = int(request_item.get("qtyAllocated", 0))
        fulfilled = int(request_item.get("qtyFulfilled", 0))

        outstanding = max(0, requested - allocated)

        quantity = min(remaining_delivery, outstanding)

        if quantity <= 0:
            continue

        new_allocated = allocated + quantity

        allocations.append({
            "requestId": request_id,
            "item": item,
            "qty": quantity
        })

        request_updates.append({
            "requestId": request_id,
            "oldAllocated": allocated,
            "newAllocated": new_allocated,
            "status": request_status_after_allocation(
                request_item, new_allocated
            )
        })

        remaining_by_item[item] -= quantity

    return allocations, request_updates


# ============================================================
# VOLUNTEERS
# ============================================================

ACTIVE_DELIVERY_STATUSES = [
    "Assigned",
    "In Progress",
    "Delayed"
]


def get_volunteers():
    volunteers = get_all_items(volunteers_table)

    for volunteer in volunteers:
        volunteer["id"] = (
            volunteer.get("id")
            or volunteer.get("volunteerId")
        )

    volunteers.sort(
        key=lambda volunteer: volunteer.get("name", "").lower()
    )

    return response(200, {
        "success": True,
        "count": len(volunteers),
        "volunteers": volunteers
    })


def update_volunteer_availability(event):
    try:
        data = parse_body(event)

        if not data:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        volunteer_id = str(
            data.get("volunteerId") or ""
        ).strip()

        availability = str(
            data.get("availability") or ""
        ).strip()

        if not volunteer_id:
            return response(400, {
                "success": False,
                "error": "Volunteer ID is required"
            })

        if availability not in ["Available", "Unavailable"]:
            return response(400, {
                "success": False,
                "error": "Availability must be Available or Unavailable"
            })

        result = volunteers_table.get_item(
            Key={"volunteerId": volunteer_id},
            ConsistentRead=True
        )

        volunteer = result.get("Item")

        if not volunteer:
            return response(404, {
                "success": False,
                "error": "Volunteer not found"
            })

        active_deliveries = [
            delivery
            for delivery in get_all_items(deliveries_table)
            if delivery.get("volunteerId") == volunteer_id
            and delivery.get("status") in ACTIVE_DELIVERY_STATUSES
        ]

        if active_deliveries:
            return response(409, {
                "success": False,
                "error": (
                    "This volunteer has active deliveries. "
                    "Complete or reassign them before changing availability."
                )
            })

        current_availability = volunteer.get("availability")

        if current_availability == availability:
            volunteer["id"] = volunteer.get("id") or volunteer_id

            return response(200, {
                "success": True,
                "message": "Availability is already set to this value",
                "volunteer": volunteer
            })

        volunteers_table.update_item(
            Key={"volunteerId": volunteer_id},
            UpdateExpression="SET #availability = :newAvailability",
            ConditionExpression="#availability = :oldAvailability",
            ExpressionAttributeNames={
                "#availability": "availability"
            },
            ExpressionAttributeValues={
                ":newAvailability": availability,
                ":oldAvailability": current_availability
            }
        )

        updated_result = volunteers_table.get_item(
            Key={"volunteerId": volunteer_id},
            ConsistentRead=True
        )

        updated_volunteer = updated_result.get("Item", {})
        updated_volunteer["id"] = (
            updated_volunteer.get("id") or volunteer_id
        )

        record_activity(
            "Volunteer",
            updated_volunteer.get("name", volunteer_id),
            f"Changed availability to {availability}",
            volunteer_id
        )

        return response(200, {
            "success": True,
            "message": "Volunteer availability updated successfully",
            "volunteer": updated_volunteer
        })

    except ClientError as error:
        print(f"Volunteer update DynamoDB error: {error}")

        if get_error_code(error) == "ConditionalCheckFailedException":
            return response(409, {
                "success": False,
                "error": (
                    "Volunteer availability changed elsewhere. "
                    "Refresh and try again."
                )
            })

        return response(500, {
            "success": False,
            "error": "Unable to update volunteer availability"
        })

    except Exception as error:
        print(f"Unexpected volunteer error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


# ============================================================
# DELIVERIES - GET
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


# ============================================================
# DELIVERIES - CREATE
# ============================================================

def create_delivery(event):
    try:
        data = parse_body(event)

        if not data:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        shelter_id = str(data.get("shelterId") or "").strip()
        scheduled_date = str(
            data.get("scheduledDate") or ""
        ).strip()

        items = data.get("items")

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

        # Use the recommendation's stable ID when supplied.
        # This prevents repeated approval from creating duplicate deliveries.
        supplied_delivery_id = data.get("deliveryId")

        if supplied_delivery_id is not None:
            delivery_id = str(supplied_delivery_id).strip()

            if (
                not delivery_id
                or len(delivery_id) > 128
                or not delivery_id.startswith("DEL-")
            ):
                return response(400, {
                    "success": False,
                    "error": "Invalid delivery ID"
                })
        else:
            delivery_id = f"DEL-{uuid.uuid4().hex[:8].upper()}"

        allocation_id = data.get("allocationId")

        if allocation_id is not None:
            allocation_id = str(allocation_id).strip()

            if not allocation_id or len(allocation_id) > 128:
                return response(400, {
                    "success": False,
                    "error": "Invalid allocation ID"
                })

        # Reject duplicate IDs before doing any allocation work.
        existing_delivery = deliveries_table.get_item(
            Key={"deliveryId": delivery_id},
            ConsistentRead=True
        ).get("Item")

        if existing_delivery:
            return response(409, {
                "success": False,
                "error": (
                    f"Delivery {delivery_id} already exists. "
                    "Refresh the page to see the existing delivery."
                )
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
            quantity = line.get("qty")

            if item not in ALLOWED_ITEMS:
                return response(400, {
                    "success": False,
                    "error": f"Invalid delivery item: {item}"
                })

            if not valid_positive_integer(quantity):
                return response(400, {
                    "success": False,
                    "error": (
                        "Item quantity must be a positive whole number"
                    )
                })

            validated_items.append({
                "item": item,
                "qty": int(quantity)
            })

        item_totals = aggregate_delivery_items(validated_items)

        request_ids = data.get("requestIds") or []

        if not isinstance(request_ids, list):
            return response(400, {
                "success": False,
                "error": "Request IDs must be a list"
            })

        # Remove duplicate request IDs while preserving their order.
        request_ids = list(dict.fromkeys(
            str(request_id).strip()
            for request_id in request_ids
            if str(request_id).strip()
        ))

        volunteer_id = str(
            data.get("volunteerId") or ""
        ).strip()

        if volunteer_id:
            volunteer_result = volunteers_table.get_item(
                Key={"volunteerId": volunteer_id}
            )

            volunteer = volunteer_result.get("Item")

            if not volunteer:
                return response(404, {
                    "success": False,
                    "error": "Volunteer not found"
                })

            if volunteer.get("availability") != "Available":
                return response(409, {
                    "success": False,
                    "error": "Selected volunteer is not available"
                })

        # Validate stock before attempting the transaction.
        for item, quantity in item_totals.items():
            result = inventory_table.get_item(
                Key={"item": item}
            )

            inventory = result.get("Item")

            if not inventory:
                return response(404, {
                    "success": False,
                    "error": f"Inventory record not found: {item}"
                })

            available = int(inventory.get("available", 0))

            if available < quantity:
                return response(409, {
                    "success": False,
                    "error": (
                        f"Insufficient {item}. "
                        f"Available: {available}, requested: {quantity}"
                    )
                })

        # Distribute the requested quantities across linked requests.
        request_allocations, request_updates = (
            build_request_allocations(
                shelter_id,
                request_ids,
                item_totals
            )
        )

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
            "requestAllocations": request_allocations,
            "createdAt": now_iso()
        }

        if allocation_id:
            delivery["allocationId"] = allocation_id

        transactions = []

        # Reserve inventory.
        for item, quantity in item_totals.items():
            transactions.append({
                "Update": {
                    "TableName": "WinterAid_Inventory",
                    "Key": serialize_map({"item": item}),
                    "UpdateExpression": (
                        "SET #available = #available - :qty, "
                        "#allocated = if_not_exists(#allocated, :zero) + :qty"
                    ),
                    "ConditionExpression": "#available >= :qty",
                    "ExpressionAttributeNames": {
                        "#available": "available",
                        "#allocated": "allocated"
                    },
                    "ExpressionAttributeValues": serialize_map({
                        ":qty": quantity,
                        ":zero": 0
                    })
                }
            })

        # Update linked request quantities.
        for update in request_updates:
            transactions.append({
                "Update": {
                    "TableName": "WinterAid_Requests",
                    "Key": serialize_map({
                        "requestId": update["requestId"]
                    }),
                    "UpdateExpression": (
                        "SET #qtyAllocated = :newAllocated, "
                        "#status = :status"
                    ),
                    "ConditionExpression": (
                        "#qtyAllocated = :oldAllocated"
                    ),
                    "ExpressionAttributeNames": {
                        "#qtyAllocated": "qtyAllocated",
                        "#status": "status"
                    },
                    "ExpressionAttributeValues": serialize_map({
                        ":newAllocated": update["newAllocated"],
                        ":oldAllocated": update["oldAllocated"],
                        ":status": update["status"]
                    })
                }
            })

        # Reserve volunteer if one was selected.
        if volunteer_id:
            transactions.append({
                "Update": {
                    "TableName": "WinterAid_Volunteers",
                    "Key": serialize_map({
                        "volunteerId": volunteer_id
                    }),
                    "UpdateExpression": (
                        "SET #availability = :assigned"
                    ),
                    "ConditionExpression": (
                        "#availability = :available"
                    ),
                    "ExpressionAttributeNames": {
                        "#availability": "availability"
                    },
                    "ExpressionAttributeValues": serialize_map({
                        ":assigned": "Assigned",
                        ":available": "Available"
                    })
                }
            })

        # The conditional Put is the final duplicate-protection layer.
        # Even two simultaneous requests with the same ID cannot both succeed.
        transactions.append({
            "Put": {
                "TableName": "WinterAid_Deliveries",
                "Item": serialize_map(delivery),
                "ConditionExpression": (
                    "attribute_not_exists(deliveryId)"
                )
            }
        })

        dynamodb_client.transact_write_items(
            TransactItems=transactions
        )

        record_activity(
            "Delivery",
            "Coordinator",
            f"Created delivery to {shelter_result['Item'].get('name', shelter_id)}",
            delivery_id
        )

        return response(201, {
            "success": True,
            "message": (
                "Delivery created and inventory reserved successfully"
            ),
            "delivery": delivery
        })

    except ValueError as error:
        return response(400, {
            "success": False,
            "error": str(error)
        })

    except ClientError as error:
        print(f"Delivery creation transaction error: {error}")

        if get_error_code(error) == "TransactionCanceledException":
            return response(409, {
                "success": False,
                "error": (
                    "Delivery could not be created. "
                    "It may already exist, or stock, request quantities "
                    "or volunteer availability may have changed. "
                    "Refresh and try again."
                )
            })

        return response(500, {
            "success": False,
            "error": "Unable to create delivery"
        })

    except Exception as error:
        print(f"Unexpected delivery creation error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


# ============================================================
# DELIVERIES - UPDATE
# ============================================================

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

        current_status = delivery.get("status")
        current_volunteer = delivery.get("volunteerId") or ""

        if current_status == "Completed":
            return response(409, {
                "success": False,
                "error": "Completed deliveries cannot be changed"
            })

        requested_volunteer = data.get("volunteerId")
        requested_status = data.get("status")

        new_volunteer = current_volunteer

        if requested_volunteer is not None:
            new_volunteer = str(requested_volunteer).strip()

            if not new_volunteer:
                return response(400, {
                    "success": False,
                    "error": "Volunteer ID cannot be empty"
                })

        new_status = requested_status or (
            "Assigned"
            if new_volunteer and current_status == "Awaiting Assignment"
            else current_status
        )

        if new_status not in ALLOWED_DELIVERY_STATUSES:
            return response(400, {
                "success": False,
                "error": "Invalid delivery status"
            })

        if new_status in ["Assigned", "In Progress", "Completed"] and not new_volunteer:
            return response(400, {
                "success": False,
                "error": "Assign a volunteer before updating this status"
            })

        if new_volunteer and new_volunteer != current_volunteer:
            volunteer_result = volunteers_table.get_item(
                Key={"volunteerId": new_volunteer}
            )

            new_volunteer_record = volunteer_result.get("Item")

            if not new_volunteer_record:
                return response(404, {
                    "success": False,
                    "error": "Volunteer not found"
                })

            if new_volunteer_record.get("availability") != "Available":
                return response(409, {
                    "success": False,
                    "error": "Selected volunteer is not available"
                })

        # ----------------------------------------------------
        # COMPLETION TRANSACTION
        # ----------------------------------------------------

        if new_status == "Completed":
            item_totals = aggregate_delivery_items(
                delivery.get("items", [])
            )

            transactions = []

            # Move stock from allocated to delivered.
            for item, quantity in item_totals.items():
                transactions.append({
                    "Update": {
                        "TableName": "WinterAid_Inventory",
                        "Key": serialize_map({"item": item}),
                        "UpdateExpression": (
                            "SET #allocated = #allocated - :qty, "
                            "#delivered = if_not_exists(#delivered, :zero) + :qty"
                        ),
                        "ConditionExpression": "#allocated >= :qty",
                        "ExpressionAttributeNames": {
                            "#allocated": "allocated",
                            "#delivered": "delivered"
                        },
                        "ExpressionAttributeValues": serialize_map({
                            ":qty": quantity,
                            ":zero": 0
                        })
                    }
                })

            # Fulfil only the exact quantities allocated to each request.
            request_allocations = delivery.get(
                "requestAllocations", []
            )

            for allocation in request_allocations:
                request_id = allocation["requestId"]
                quantity = int(allocation["qty"])

                request_result = requests_table.get_item(
                    Key={"requestId": request_id}
                )

                request_item = request_result.get("Item")

                if not request_item:
                    raise ValueError(
                        f"Linked request not found: {request_id}"
                    )

                old_fulfilled = int(
                    request_item.get("qtyFulfilled", 0)
                )

                new_fulfilled = old_fulfilled + quantity

                allocated = int(
                    request_item.get("qtyAllocated", 0)
                )

                if new_fulfilled > allocated:
                    raise ValueError(
                        f"Request {request_id} has insufficient allocated quantity"
                    )

                new_request_status = request_status_after_fulfilment(
                    request_item,
                    new_fulfilled
                )

                transactions.append({
                    "Update": {
                        "TableName": "WinterAid_Requests",
                        "Key": serialize_map({
                            "requestId": request_id
                        }),
                        "UpdateExpression": (
                            "SET #qtyFulfilled = :newFulfilled, "
                            "#status = :status"
                        ),
                        "ConditionExpression": (
                            "#qtyFulfilled = :oldFulfilled "
                            "AND #qtyAllocated >= :newFulfilled"
                        ),
                        "ExpressionAttributeNames": {
                            "#qtyFulfilled": "qtyFulfilled",
                            "#qtyAllocated": "qtyAllocated",
                            "#status": "status"
                        },
                        "ExpressionAttributeValues": serialize_map({
                            ":newFulfilled": new_fulfilled,
                            ":oldFulfilled": old_fulfilled,
                            ":status": new_request_status
                        })
                    }
                })

            # Determine whether this volunteer has another active delivery.
            other_active_deliveries = []

            if new_volunteer:
                other_active_deliveries = [
                    d for d in get_all_items(deliveries_table)
                    if d.get("deliveryId") != delivery_id
                    and d.get("volunteerId") == new_volunteer
                    and d.get("status") in [
                        "Assigned", "In Progress", "Delayed"
                    ]
                ]

            volunteer_availability = (
                "Assigned" if other_active_deliveries
                else "Available"
            )

            transactions.append({
                "Update": {
                    "TableName": "WinterAid_Volunteers",
                    "Key": serialize_map({
                        "volunteerId": new_volunteer
                    }),
                    "UpdateExpression": (
                        "SET #availability = :availability "
                        "ADD #completedDeliveries :one"
                    ),
                    "ExpressionAttributeNames": {
                        "#availability": "availability",
                        "#completedDeliveries": "completedDeliveries"
                    },
                    "ExpressionAttributeValues": serialize_map({
                        ":availability": volunteer_availability,
                        ":one": 1
                    })
                }
            })

            # Delivery status update is conditional to prevent double completion.
            transactions.append({
                "Update": {
                    "TableName": "WinterAid_Deliveries",
                    "Key": serialize_map({
                        "deliveryId": delivery_id
                    }),
                    "UpdateExpression": (
                        "SET #status = :completed, #updatedAt = :updatedAt"
                    ),
                    "ConditionExpression": (
                        "#status <> :completed"
                    ),
                    "ExpressionAttributeNames": {
                        "#status": "status",
                        "#updatedAt": "updatedAt"
                    },
                    "ExpressionAttributeValues": serialize_map({
                        ":completed": "Completed",
                        ":updatedAt": now_iso()
                    })
                }
            })

            dynamodb_client.transact_write_items(
                TransactItems=transactions
            )

            completed_volunteer_result = volunteers_table.get_item(
                Key={"volunteerId": new_volunteer}
            )
            completed_volunteer = completed_volunteer_result.get("Item", {})

            record_activity(
                "Delivery",
                completed_volunteer.get("name", new_volunteer),
                f"Completed delivery {delivery_id}",
                delivery_id
            )

            updated = deliveries_table.get_item(
                Key={"deliveryId": delivery_id}
            )["Item"]

            return response(200, {
                "success": True,
                "message": (
                    "Delivery completed. Inventory, requests and "
                    "volunteer records updated successfully."
                ),
                "delivery": updated
            })

        # ----------------------------------------------------
        # ASSIGNMENT / NORMAL STATUS UPDATE
        # ----------------------------------------------------

        transactions = []

        if new_volunteer != current_volunteer:
            # Release the previous volunteer only if they have no other
            # active deliveries.
            if current_volunteer:
                other_old_deliveries = [
                    d for d in get_all_items(deliveries_table)
                    if d.get("deliveryId") != delivery_id
                    and d.get("volunteerId") == current_volunteer
                    and d.get("status") in [
                        "Assigned", "In Progress", "Delayed"
                    ]
                ]

                if not other_old_deliveries:
                    transactions.append({
                        "Update": {
                            "TableName": "WinterAid_Volunteers",
                            "Key": serialize_map({
                                "volunteerId": current_volunteer
                            }),
                            "UpdateExpression": (
                                "SET #availability = :available"
                            ),
                            "ExpressionAttributeNames": {
                                "#availability": "availability"
                            },
                            "ExpressionAttributeValues": serialize_map({
                                ":available": "Available"
                            })
                        }
                    })

            transactions.append({
                "Update": {
                    "TableName": "WinterAid_Volunteers",
                    "Key": serialize_map({
                        "volunteerId": new_volunteer
                    }),
                    "UpdateExpression": (
                        "SET #availability = :assigned"
                    ),
                    "ConditionExpression": (
                        "#availability = :available"
                    ),
                    "ExpressionAttributeNames": {
                        "#availability": "availability"
                    },
                    "ExpressionAttributeValues": serialize_map({
                        ":assigned": "Assigned",
                        ":available": "Available"
                    })
                }
            })

        transactions.append({
            "Update": {
                "TableName": "WinterAid_Deliveries",
                "Key": serialize_map({
                    "deliveryId": delivery_id
                }),
                "UpdateExpression": (
                    "SET #status = :status, "
                    "#volunteerId = :volunteerId, "
                    "#updatedAt = :updatedAt"
                ),
                "ConditionExpression": (
                    "#status <> :completed"
                ),
                "ExpressionAttributeNames": {
                    "#status": "status",
                    "#volunteerId": "volunteerId",
                    "#updatedAt": "updatedAt"
                },
                "ExpressionAttributeValues": serialize_map({
                    ":status": new_status,
                    ":volunteerId": new_volunteer,
                    ":updatedAt": now_iso(),
                    ":completed": "Completed"
                })
            }
        })

        dynamodb_client.transact_write_items(
            TransactItems=transactions
        )

        if new_volunteer != current_volunteer:
            assigned_volunteer_result = volunteers_table.get_item(
                Key={"volunteerId": new_volunteer}
            )
            assigned_volunteer = assigned_volunteer_result.get("Item", {})

            record_activity(
                "Delivery",
                "Coordinator",
                f"Assigned delivery {delivery_id} to "
                f"{assigned_volunteer.get('name', new_volunteer)}",
                delivery_id
            )
        elif new_status != current_status:
            current_volunteer_result = volunteers_table.get_item(
                Key={"volunteerId": current_volunteer}
            ) if current_volunteer else {}
            current_volunteer_record = current_volunteer_result.get("Item", {})
            actor = current_volunteer_record.get("name", current_volunteer or "Coordinator")

            record_activity(
                "Delivery",
                actor,
                f"Updated delivery {delivery_id} status from "
                f"{current_status} to {new_status}",
                delivery_id
            )

        updated = deliveries_table.get_item(
            Key={"deliveryId": delivery_id}
        )["Item"]

        return response(200, {
            "success": True,
            "message": "Delivery updated successfully",
            "delivery": updated
        })

    except ValueError as error:
        return response(400, {
            "success": False,
            "error": str(error)
        })

    except ClientError as error:
        print(f"Delivery update transaction error: {error}")

        if get_error_code(error) == "TransactionCanceledException":
            return response(409, {
                "success": False,
                "error": (
                    "Delivery update failed. Stock, request quantities, "
                    "or volunteer availability may have changed. "
                    "Refresh and try again."
                )
            })

        return response(500, {
            "success": False,
            "error": "Unable to update delivery"
        })

    except Exception as error:
        print(f"Unexpected delivery update error: {error}")

        return response(500, {
            "success": False,
            "error": "An unexpected error occurred"
        })


# ============================================================
# ALERTS - GET
# ============================================================

def get_alerts():
    alerts = get_all_items(alerts_table)

    severity_order = {
        "Critical": 0,
        "High": 1,
        "Medium": 2,
        "Low": 3
    }

    # Active alerts first, then resolved alerts.
    # Within each group, sort by severity and creation time.
    alerts.sort(
        key=lambda alert: (
            alert.get("status") != "Active",
            severity_order.get(alert.get("severity"), 4),
            alert.get("createdAt", "")
        )
    )

    active_count = sum(
        1 for alert in alerts
        if alert.get("status") == "Active"
    )

    return response(200, {
        "success": True,
        "count": len(alerts),
        "activeCount": active_count,
        "alerts": alerts
    })

def get_activity():
    try:
        activities = get_all_items(activity_table)

        activities.sort(
            key=lambda activity: activity.get("timestamp", ""),
            reverse=True
        )

        return response(200, {
            "success": True,
            "count": len(activities),
            "activities": activities
        })

    except Exception as error:
        print(f"Get activity error: {error}")

        return response(500, {
            "success": False,
            "message": "Failed to fetch activity log"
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

        if path == "/shelters":
            if method == "GET":
                return get_shelters()
            if method == "POST":
                return create_shelter(event)

        elif path == "/requests":
            if method == "GET":
                return get_requests()
            if method == "POST":
                return create_request(event)

        elif path == "/donations":
            if method == "GET":
                return get_donations()
            if method == "POST":
                return create_donation(event)
            if method == "PATCH":
                return verify_donation(event)

        elif path == "/inventory":
            if method == "GET":
                return get_inventory()

        elif path == "/volunteers":
            if method == "GET":
                return get_volunteers()
            if method == "PATCH":
                return update_volunteer_availability(event)

        elif path == "/deliveries":
            if method == "GET":
                return get_deliveries()
            if method == "POST":
                return create_delivery(event)
            if method == "PATCH":
                return update_delivery(event)

        elif path == "/alerts":
            if method == "GET":
                return get_alerts()
        
        elif path == "/activity":
            if method == "GET":
                return get_activity()

        return response(404, {
            "success": False,
            "error": "Route not found"
        })

    except Exception as error:
        print(f"Lambda handler error: {error}")

        return response(500, {
            "success": False,
            "error": "Internal server error"
        })
