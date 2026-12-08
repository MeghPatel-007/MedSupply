# MedSupply

An AI-powered medicine supply intelligence platform that predicts stockout and expiry risks across healthcare facilities and recommends human-approved lateral transfers and procurement orders.

## Language

**Facility**:
A healthcare site (e.g., Facility A, B, or C) that holds medicine inventory and consumes stock daily.
_Avoid_: Warehouse, clinic, node

**Medicine**:
A pharmaceutical product (e.g., Medicine X, Y, or Z) tracked at each facility, optionally requiring cold-chain storage.
_Avoid_: Drug, SKU, item

**Batch**:
A distinct lot of a medicine at a facility with a specific unit quantity and remaining shelf life in days.
_Avoid_: Lot, shipment

**Days of Inventory Remaining (DOI)**:
Projected days before on-hand stock runs out at predicted daily demand.
_Avoid_: Runway, stock days

**Safety Stock**:
Minimum buffer inventory a facility must retain and cannot donate below during redistribution.
_Avoid_: Reserve, minimum stock

**Pipeline Inventory**:
Ordered medicine units from approved procurement orders not yet received on hand.
_Avoid_: In-transit stock, pending stock

**Lateral Transfer**:
A human-approved movement of usable batch stock from a donor facility with surplus or expiry risk to a deficit recipient facility.
_Avoid_: Redistribution order, internal shipment

**Procurement Order**:
A human-approved supplier purchase order triggered when stock falls below the reorder point or deficits remain after transfers.
_Avoid_: Purchase request, restock

**Surge Multiplier**:
A global scenario factor applied to predicted daily demand to stress-test stockout and expiry risk.
_Avoid_: Demand factor, stress slider

**Reorder Point (ROP)**:
Inventory threshold (`D_pred * L + S_safe`) at or below which a facility triggers a procurement order.
_Avoid_: Order trigger, threshold

**First-Expired, First-Out (FEFO)**:
Batch selection rule that draws units from the earliest-expiring usable batch first during a lateral transfer.
_Avoid_: FIFO, LIFO
