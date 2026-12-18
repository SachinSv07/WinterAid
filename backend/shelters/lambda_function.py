
import json
import boto3
import uuid
from decimal import Decimal
from datetime import datetime, timezone
from botocore.exceptions import ClientError

dynamodb = boto3.resource("dynamodb")
shelters_table = dynamodb.Table("WinterAid_Shelters")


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


def get_shelters():
    result = shelters_table.scan()
    shelters = result.get("Items", [])

    while "LastEvaluatedKey" in result:
        result = shelters_table.scan(
            ExclusiveStartKey=result["LastEvaluatedKey"]
        )
        shelters.extend(result.get("Items", []))

    return response(200, {
        "success": True,
        "count": len(shelters),
        "shelters": shelters
    })


def create_shelter(event):
    try:
        body = event.get("body")

        if not body:
            return response(400, {
                "success": False,
                "error": "Request body is required"
            })

        if event.get("isBase64Encoded"):
            import base64
            body = base64.b64decode(body).decode("utf-8")

        data = json.loads(body)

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
            if data.get(field) is None or str(data.get(field)).strip() == ""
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

    except ValueError:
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


def lambda_handler(event, context):
    try:
        method = (
            event.get("requestContext", {})
            .get("http", {})
            .get("method", "GET")
        )

        if method == "GET":
            return get_shelters()

        if method == "POST":
            return create_shelter(event)

        return response(405, {
            "success": False,
            "error": "Method not allowed"
        })

    except Exception as error:
        print(f"Lambda error: {error}")
        return response(500, {
            "success": False,
            "error": "Internal server error"
        })
