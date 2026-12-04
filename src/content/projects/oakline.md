---
title: "Oakline — Sales Review for Insurance Agencies"
summary: "I built Oakline’s sale-correction workflow, from the agent’s edit request to the agency owner’s review. Owners can compare recorded and proposed values side by side and approve several corrections together."
period: "2026"
stack: ["typescript", "next.js", "trpc", "prisma", "postgresql"]
order: 0.4
section: recent
roleTag: Product engineering
facts:
  context: Agents need an owner to review corrections to recorded sales.
  contribution: I built the agent request form, the owner review queue, and a database constraint limiting each sale to one pending correction.
  result: Owners can review corrections in batches while preserving decisions another owner has already made.
---

## Scope

When an insurance agent spots a mistake in a recorded sale, the agency owner needs to see what the agent wants to change and why. I added a way for agents to request a correction directly from their sales ledger and for owners to review it before the sale changes.

## What I built

On the agent’s side, I added a form for the proposed values and the reason for the correction. I added a PostgreSQL constraint that allows one pending request per sale. Even if two submissions arrive together, only one enters the review queue.

On the owner’s side, I added a comparison that highlights each changed field beside its recorded value. Owners can select several requests and approve or reject them together. Each decision applies only while the request is pending.

## Outcome

Two owners can work through the same queue without overwriting each other’s decisions. If one owner reviews a request while the other is selecting a batch, Oakline skips that request, processes the rest, and tells the second owner that the selection changed. I added tests for that overlap and a browser test for approving several requests in one action.
