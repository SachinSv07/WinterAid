
import json
import httpx

from strands import tool


API_BASE_URL = "https://rfozojdan3.execute-api.ap-southeast-2.amazonaws.com"


def fetch_data(endpoint: str, collection: str) -> list:
    """Fetch records from the WinterAid AWS API."""
    try:
        response = httpx.get(
            f"{API_BASE_URL}/{endpoint}",
            headers={
                "Cache-Control": "no-cache, no-store",
                "Pragma": "no-cache",
            },
            timeout=15.0,
        )
        response.raise_for_status()
        data = response.json()
        if not data.get("success"):
            raise RuntimeError(data.get("message", f"API returned success=false for {endpoint}"))
        records = data.get(collection)
        if not isinstance(records, list):
            raise RuntimeError(f"Unexpected {collection} response from WinterAid API")
        return records
    except httpx.HTTPError as error:
        raise RuntimeError(f"Could not retrieve {collection} from WinterAid: {error}") from error


def execute_api_action(method: str, endpoint: str, payload: dict) -> dict:
    """Execute a write request. Called only by the confirmation handler."""
    try:
        response = httpx.request(
            method,
            f"{API_BASE_URL}/{endpoint}",
            json=payload,
            timeout=25.0,
        )
        try:
            data = response.json()
        except ValueError:
            data = {"message": response.text or "The API returned a non-JSON response."}

        if response.is_error or not isinstance(data, dict) or not data.get("success"):
            detail = data.get("message") or data.get("error") or data.get("detail") or response.text
            raise RuntimeError(f"WinterAid API rejected the action (HTTP {response.status_code}): {detail}")
        return data
    except httpx.HTTPError as error:
        raise RuntimeError(f"Could not confirm the API result: {error}. Check the delivery before retrying.") from error


@tool
def get_shelters() -> list:
    """Get all WinterAid shelters, including their location, status, priority, and number of people supported."""
    records = fetch_data("shelters", "shelters")
    return [{
        "shelterId": item.get("shelterId"), "name": item.get("name"),
        "location": item.get("location"), "status": item.get("status"),
        "priority": item.get("priority"), "peopleSupported": item.get("peopleSupported"),
    } for item in records]


@tool
def get_requests() -> list:
    """Get all shelter resource requests, including requested, allocated, and fulfilled quantities, priority, and status."""
    records = fetch_data("requests", "requests")
    return [{
        "requestId": item.get("requestId"), "shelterId": item.get("shelterId"),
        "item": item.get("item"), "qtyRequested": item.get("qtyRequested"),
        "qtyAllocated": item.get("qtyAllocated"), "qtyFulfilled": item.get("qtyFulfilled"),
        "priority": item.get("priority"), "status": item.get("status"),
        "date": item.get("date"), "notes": item.get("notes", ""),
    } for item in records]


@tool
def get_inventory() -> list:
    """Get current WinterAid inventory levels, including available, allocated, delivered quantities, and low-stock thresholds."""
    records = fetch_data("inventory", "inventory")
    return [{
        "item": item.get("item"), "totalCollected": item.get("totalCollected"),
        "available": item.get("available"), "allocated": item.get("allocated"),
        "delivered": item.get("delivered"), "lowStockThreshold": item.get("lowStockThreshold"),
    } for item in records]


@tool
def get_volunteers() -> list:
    """Get WinterAid volunteers and their availability status and completed delivery counts. Does not expose contact details."""
    records = fetch_data("volunteers", "volunteers")
    return [{
        "volunteerId": item.get("volunteerId"), "name": item.get("name"),
        "availability": item.get("availability"), "completedDeliveries": item.get("completedDeliveries"),
    } for item in records]


@tool
def get_deliveries() -> list:
    """Get WinterAid deliveries, including shelter, volunteer, items, scheduled date, and delivery status."""
    records = fetch_data("deliveries", "deliveries")
    return [{
        "deliveryId": item.get("deliveryId"), "shelterId": item.get("shelterId"),
        "volunteerId": item.get("volunteerId"), "items": item.get("items", []),
        "requestIds": item.get("requestIds", []), "scheduledDate": item.get("scheduledDate"),
        "status": item.get("status"),
    } for item in records]


@tool
def get_alerts() -> list:
    """Get WinterAid monitoring alerts, including severity, alert type, related record, message, and resolution status. Use this to identify critical risks, low inventory, overdue deliveries, and unassigned deliveries."""
    records = fetch_data("alerts", "alerts")
    return [{
        "alertId": item.get("alertId"),
        "alertType": item.get("alertType"),
        "severity": item.get("severity"),
        "relatedRecordId": item.get("relatedRecordId"),
        "message": item.get("message"),
        "status": item.get("status"),
        "createdAt": item.get("createdAt"),
        "updatedAt": item.get("updatedAt"),
        "resolvedAt": item.get("resolvedAt"),
    } for item in records]


@tool
def generate_allocation_recommendations() -> list:
    """Generate read-only allocation recommendations using the same priority and stock rules as the WinterAid dashboard. Does not approve allocations or modify AWS data."""
    shelters = fetch_data("shelters", "shelters")
    requests = fetch_data("requests", "requests")
    inventory = fetch_data("inventory", "inventory")

    priority_order = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3}
    remaining_stock = {item["item"]: max(0, int(item.get("available", 0))) for item in inventory}
    shelter_map = {item.get("shelterId", item.get("id")): item for item in shelters}
    eligible = []

    for request in requests:
        shelter = shelter_map.get(request.get("shelterId"))
        outstanding = int(request.get("qtyRequested", 0)) - int(request.get("qtyAllocated", 0))
        if shelter and shelter.get("status") != "Closed" and request.get("status") in ["Pending", "Under Review"] and outstanding > 0:
            eligible.append(request)

    eligible.sort(key=lambda r: (priority_order.get(r.get("priority"), 99), str(r.get("date", ""))))
    grouped = {}

    for request in eligible:
        shelter_id = request.get("shelterId")
        item = request.get("item")
        outstanding = int(request.get("qtyRequested", 0)) - int(request.get("qtyAllocated", 0))
        available = remaining_stock.get(item, 0)
        quantity = min(outstanding, available)
        if quantity <= 0:
            continue
        remaining_stock[item] = available - quantity
        if shelter_id not in grouped:
            grouped[shelter_id] = {"priority": request.get("priority"), "needs": [], "recommended": {}}
        group = grouped[shelter_id]
        if priority_order.get(request.get("priority"), 99) < priority_order.get(group["priority"], 99):
            group["priority"] = request.get("priority")
        group["needs"].append({"item": item, "qty": outstanding, "requestId": request.get("requestId", request.get("id"))})
        group["recommended"][item] = group["recommended"].get(item, 0) + quantity

    recommendations = []
    for shelter_id, group in grouped.items():
        shelter = shelter_map[shelter_id]
        total_needed = sum(need["qty"] for need in group["needs"])
        total_recommended = sum(group["recommended"].values())
        fully_covered = total_needed == total_recommended
        recommendations.append({
            "shelterId": shelter_id, "shelterName": shelter.get("name"), "priority": group["priority"],
            "needs": group["needs"],
            "recommended": [{"item": item, "qty": qty} for item, qty in group["recommended"].items()],
            "totalNeeded": total_needed, "totalRecommended": total_recommended, "fullyCovered": fully_covered,
            "reason": (f"Available stock can cover all {total_needed} outstanding requested items." if fully_covered else f"Stock is limited. Recommended {total_recommended} of {total_needed} outstanding requested items."),
        })
    return recommendations


@tool
def recommend_volunteers() -> list:
    """Recommend available volunteers for deliveries awaiting assignment. Prioritizes volunteers with fewer completed deliveries. Does not assign volunteers or modify AWS data."""
    deliveries = fetch_data("deliveries", "deliveries")
    volunteers = fetch_data("volunteers", "volunteers")
    available_volunteers = [v for v in volunteers if v.get("availability") == "Available"]
    terminal_statuses = {"Completed", "Cancelled"}
    busy_ids = {
        d.get("volunteerId") for d in deliveries
        if d.get("volunteerId") and d.get("status") not in terminal_statuses and d.get("status") != "Awaiting Assignment"
    }
    candidates = [v for v in available_volunteers if v.get("volunteerId") not in busy_ids]
    candidates.sort(key=lambda v: int(v.get("completedDeliveries", 0)))
    pending = [d for d in deliveries if d.get("status") == "Awaiting Assignment"]
    recommendations = []
    used = set()

    for delivery in pending:
        suitable = [v for v in candidates if v.get("volunteerId") not in used]
        if not suitable:
            recommendations.append({"deliveryId": delivery.get("deliveryId"), "shelterId": delivery.get("shelterId"), "items": delivery.get("items", []), "recommendedVolunteer": None, "reason": "No eligible available volunteers remain."})
            continue
        selected = suitable[0]
        volunteer_id = selected.get("volunteerId")
        used.add(volunteer_id)
        recommendations.append({
            "deliveryId": delivery.get("deliveryId"), "shelterId": delivery.get("shelterId"), "items": delivery.get("items", []),
            "recommendedVolunteer": {"volunteerId": volunteer_id, "name": selected.get("name"), "completedDeliveries": selected.get("completedDeliveries", 0)},
            "reason": "Available volunteer with the fewest completed deliveries among eligible candidates.",
        })
    return recommendations
