
import os
import httpx

from strands import tool


API_BASE_URL = "https://rfozojdan3.execute-api.ap-southeast-2.amazonaws.com"


def fetch_data(endpoint: str, collection: str) -> list:
    """
    Fetch records from the WinterAid AWS API.
    """

    try:
        response = httpx.get(
            f"{API_BASE_URL}/{endpoint}",
            timeout=15.0,
        )
        response.raise_for_status()

        data = response.json()

        if not data.get("success"):
            return []

        return data.get(collection, [])

    except httpx.HTTPError as error:
        raise RuntimeError(
            f"Could not retrieve {collection} from WinterAid: {error}"
        )


@tool
def get_shelters() -> list:
    """Get all WinterAid shelters, including their location,
    status, priority, and number of people supported.
    """
    records = fetch_data("shelters", "shelters")

    return [
        {
            "shelterId": item.get("shelterId"),
            "name": item.get("name"),
            "location": item.get("location"),
            "status": item.get("status"),
            "priority": item.get("priority"),
            "peopleSupported": item.get("peopleSupported"),
        }
        for item in records
    ]


@tool
def get_requests() -> list:
    """Get all shelter resource requests, including requested,
    allocated, and fulfilled quantities, priority, and status.
    """
    records = fetch_data("requests", "requests")

    return [
        {
            "requestId": item.get("requestId"),
            "shelterId": item.get("shelterId"),
            "item": item.get("item"),
            "qtyRequested": item.get("qtyRequested"),
            "qtyAllocated": item.get("qtyAllocated"),
            "qtyFulfilled": item.get("qtyFulfilled"),
            "priority": item.get("priority"),
            "status": item.get("status"),
            "date": item.get("date"),
            "notes": item.get("notes", ""),
        }
        for item in records
    ]


@tool
def get_inventory() -> list:
    """Get current WinterAid inventory levels, including available,
    allocated, delivered quantities, and low-stock thresholds.
    """
    records = fetch_data("inventory", "inventory")

    return [
        {
            "item": item.get("item"),
            "totalCollected": item.get("totalCollected"),
            "available": item.get("available"),
            "allocated": item.get("allocated"),
            "delivered": item.get("delivered"),
            "lowStockThreshold": item.get("lowStockThreshold"),
        }
        for item in records
    ]


@tool
def get_volunteers() -> list:
    """Get WinterAid volunteers and their availability status
    and completed delivery counts. Does not expose contact details.
    """
    records = fetch_data("volunteers", "volunteers")

    return [
        {
            "volunteerId": item.get("volunteerId"),
            "name": item.get("name"),
            "availability": item.get("availability"),
            "completedDeliveries": item.get("completedDeliveries"),
        }
        for item in records
    ]


@tool
def get_deliveries() -> list:
    """Get WinterAid deliveries, including shelter, volunteer,
    items, scheduled date, and delivery status.
    """
    records = fetch_data("deliveries", "deliveries")

    return [
        {
            "deliveryId": item.get("deliveryId"),
            "shelterId": item.get("shelterId"),
            "volunteerId": item.get("volunteerId"),
            "items": item.get("items", []),
            "requestIds": item.get("requestIds", []),
            "scheduledDate": item.get("scheduledDate"),
            "status": item.get("status"),
        }
        for item in records
    ]


@tool
def generate_allocation_recommendations() -> list:
    """
    Generate read-only allocation recommendations using the same
    priority and stock allocation rules as the WinterAid dashboard.
    Does not approve allocations or modify AWS data.
    """

    shelters = fetch_data("shelters", "shelters")
    requests = fetch_data("requests", "requests")
    inventory = fetch_data("inventory", "inventory")

    # Priority order matches the frontend.
    priority_order = {
        "Critical": 0,
        "High": 1,
        "Medium": 2,
        "Low": 3,
    }

    # Track remaining stock to prevent over-allocation.
    remaining_stock = {
        item["item"]: max(0, int(item.get("available", 0)))
        for item in inventory
    }

    shelter_map = {
        item.get("shelterId", item.get("id")): item
        for item in shelters
    }

    # Filter eligible requests.
    eligible = []

    for request in requests:
        shelter_id = request.get("shelterId")
        shelter = shelter_map.get(shelter_id)

        outstanding = (
            int(request.get("qtyRequested", 0))
            - int(request.get("qtyAllocated", 0))
        )

        if (
            shelter
            and shelter.get("status") != "Closed"
            and request.get("status") in ["Pending", "Under Review"]
            and outstanding > 0
        ):
            eligible.append(request)

    # Critical > High > Medium > Low, oldest first.
    eligible.sort(
        key=lambda r: (
            priority_order.get(r.get("priority"), 99),
            str(r.get("date", ""))
        )
    )

    grouped = {}

    for request in eligible:
        shelter_id = request.get("shelterId")
        item = request.get("item")

        outstanding = (
            int(request.get("qtyRequested", 0))
            - int(request.get("qtyAllocated", 0))
        )

        available = remaining_stock.get(item, 0)
        quantity = min(outstanding, available)

        if quantity <= 0:
            continue

        remaining_stock[item] = available - quantity

        if shelter_id not in grouped:
            grouped[shelter_id] = {
                "priority": request.get("priority"),
                "needs": [],
                "recommended": {}
            }

        group = grouped[shelter_id]

        if priority_order.get(request.get("priority"), 99) < \
           priority_order.get(group["priority"], 99):
            group["priority"] = request.get("priority")

        group["needs"].append({
            "item": item,
            "qty": outstanding,
            "requestId": request.get("requestId", request.get("id"))
        })

        group["recommended"][item] = (
            group["recommended"].get(item, 0) + quantity
        )

    recommendations = []

    for shelter_id, group in grouped.items():
        shelter = shelter_map[shelter_id]

        total_needed = sum(
            need["qty"] for need in group["needs"]
        )

        total_recommended = sum(
            group["recommended"].values()
        )

        fully_covered = total_needed == total_recommended

        recommendations.append({
            "shelterId": shelter_id,
            "shelterName": shelter.get("name"),
            "priority": group["priority"],
            "needs": group["needs"],
            "recommended": [
                {"item": item, "qty": qty}
                for item, qty in group["recommended"].items()
            ],
            "totalNeeded": total_needed,
            "totalRecommended": total_recommended,
            "fullyCovered": fully_covered,
            "reason": (
                f"Available stock can cover all {total_needed} "
                f"outstanding requested items."
                if fully_covered else
                f"Stock is limited. Recommended {total_recommended} "
                f"of {total_needed} outstanding requested items."
            )
        })

    return recommendations


@tool
def recommend_volunteers() -> list:
    """
    Recommend available volunteers for deliveries awaiting assignment.
    Prioritizes volunteers with fewer completed deliveries.
    Does not assign volunteers or modify AWS data.
    """

    deliveries = fetch_data("deliveries", "deliveries")
    volunteers = fetch_data("volunteers", "volunteers")

    # Only volunteers currently marked Available.
    available_volunteers = [
        volunteer
        for volunteer in volunteers
        if volunteer.get("availability") == "Available"
    ]

    # Exclude volunteers already assigned to active deliveries.
    terminal_statuses = {"Completed", "Cancelled"}

    busy_volunteer_ids = {
        delivery.get("volunteerId")
        for delivery in deliveries
        if delivery.get("volunteerId")
        and delivery.get("status") not in terminal_statuses
        and delivery.get("status") != "Awaiting Assignment"
    }

    candidates = [
        volunteer
        for volunteer in available_volunteers
        if volunteer.get("volunteerId") not in busy_volunteer_ids
    ]

    # Fairness: prioritize volunteers with fewer completed deliveries.
    candidates.sort(
        key=lambda v: int(v.get("completedDeliveries", 0))
    )

    # Find deliveries awaiting assignment.
    pending_deliveries = [
        delivery
        for delivery in deliveries
        if delivery.get("status") == "Awaiting Assignment"
    ]

    recommendations = []
    used_volunteers = set()

    for delivery in pending_deliveries:

        suitable_volunteers = [
            volunteer
            for volunteer in candidates
            if volunteer.get("volunteerId") not in used_volunteers
        ]

        if not suitable_volunteers:
            recommendations.append({
                "deliveryId": delivery.get("deliveryId"),
                "shelterId": delivery.get("shelterId"),
                "items": delivery.get("items", []),
                "recommendedVolunteer": None,
                "reason": "No eligible available volunteers remain."
            })
            continue

        selected = suitable_volunteers[0]
        volunteer_id = selected.get("volunteerId")

        used_volunteers.add(volunteer_id)

        recommendations.append({
            "deliveryId": delivery.get("deliveryId"),
            "shelterId": delivery.get("shelterId"),
            "items": delivery.get("items", []),
            "recommendedVolunteer": {
                "volunteerId": volunteer_id,
                "name": selected.get("name"),
                "completedDeliveries": selected.get(
                    "completedDeliveries", 0
                )
            },
            "reason": (
                "Available volunteer with the fewest "
                "completed deliveries among eligible candidates."
            )
        })

    return recommendations
