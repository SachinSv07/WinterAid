
import json
import boto3
import uuid
import base64

from decimal import Decimal
from datetime import datetime, timezone
from botocore.exceptions import ClientError


dynamodb = boto3.resource("dynamodb")

shelters_table = dynamodb.Table("WinterAid_Shelters")
requests_table = dynamodb.Table("WinterAid_Requests")


# -----------------------------
# COMMON HELPERS
# -----------------------------

def decimal_to_number(value):
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    raise TypeError


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json"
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


# -----------------------------
# SHELTERS
# -----------------------------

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
        people = int(data["peopleSupported"])

        if people <= 0:
            return response(400, {
                "success": False,
                "error": "People supported must be greater than zero"
            })

        if data["status"] not in ["Active", "At Capacity", "Closed"]:
            return response(400, {
                "success": False,
                "error": "Invalid shelter status"
            })

        if data["priority"] not in ["Critical", "High", "Medium", "Low"]:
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
            "contactName": str(data.get("contactName") or "Not provided").strip(),
            "contactPhone": str(data["contactPhone"]).strip(),
            "contactEmail": str(data["contactEmail"]).strip(),
            "lastUpdated": datetime.now(timezone.utc).isoformat()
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


# -----------------------------
# REQUESTS
# -----------------------------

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

        # Validate that the shelter exists.
        shelter_result = shelters_table.get_item(
            Key={"shelterId": shelter_id}
        )

        if "Item" not in shelter_result:
            return response(404, {
                "success": False,
                "error": "Shelter not found"
            })

        # Validate item.
        allowed_items = [
            "Blankets",
            "Winter Jackets",
            "Food Kits",
            "Medical Kits",
            "Sleeping Bags"
        ]

        item = str(data["item"]).strip()

        if item not in allowed_items:
            return response(400, {
                "success": False,
                "error": "Invalid request item"
            })

        # Validate quantity.
        quantity = data["qtyRequested"]

        if isinstance(quantity, bool):
            return response(400, {
                "success": False,
                "error": "Quantity must be a positive whole number"
            })

        if isinstance(quantity, float) and not quantity.is_integer():
            return response(400, {
                "success": False,
                "error": "Quantity must be a positive whole number"
            })

        quantity = int(quantity)

        if quantity <= 0:
            return response(400, {
                "success": False,
                "error": "Quantity must be greater than zero"
            })

        # Validate priority.
        priority = str(data["priority"]).strip()

        if priority not in ["Critical", "High", "Medium", "Low"]:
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


# -----------------------------
# MAIN ROUTER
# -----------------------------

def lambda_handler(event, context):
    try:
        method = (
            event.get("requestContext", {})
            .get("http", {})
            .get("method", "GET")
        )

        path = event.get("rawPath", "")

        # Shelter endpoints
        if path == "/shelters":
            if method == "GET":
                return get_shelters()

            if method == "POST":
                return create_shelter(event)

        # Request endpoints
        elif path == "/requests":
            if method == "GET":
                return get_requests()

            if method == "POST":
                return create_request(event)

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
