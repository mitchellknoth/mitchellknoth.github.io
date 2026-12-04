---
title: "Oakline — Building an operating platform for independent insurance agencies"
summary: "I started Oakline to replace a brokerage workflow split between chat and spreadsheets. I lead product and engineering, from the ledger agents use to record business to the reporting, permissions, and release process that make those records dependable."
period: "March 2026–present"
stack: ["TypeScript", "Next.js", "tRPC", "PostgreSQL", "AWS", "Terraform"]
order: 0.4
section: recent
roleTag: Product & engineering lead
href: "https://oaklinehq.io/"
facts:
  context: Independent agencies sell across multiple carriers. Agents need to record a policy quickly, and owners need to understand the business behind each total.
  contribution: I wrote the original product brief, designed the agency data model, built the application and cloud delivery pipeline, and set the review rules for AI-assisted development.
  result: One sales ledger connects historical imports, daily submissions, owner review, and production reporting. Agencies can configure the carriers they sell without changing another agency’s workspace.
---

## From a message to a book of business

The starting point for Oakline was an agent posting a sale in chat and someone maintaining a spreadsheet. That works well enough for announcing a win. It gets harder when the owner wants to know which carriers drove this month’s production, or whether a change to an earlier sale is already in the total.

I wrote the first product brief in March 2026. My original plan put backend services in one phase and screens in another. That would have left the agency owner waiting through both phases to try anything. I changed the sequence. First came an agent recording a policy with a server-calculated commission estimate. Then came the owner’s view of the sales behind a production total. It gave the owner something concrete to evaluate and forced me to settle what a sale means before adding more ways to enter one.

Today the product I’m building spans spreadsheet onboarding, carrier and product configuration, agent rosters, sales entry, and production dashboards. Owners can examine annualized premium by carrier and product or look for changes in agent activity. A shared calendar handles meetings and invitations with their own visibility rules. Agency-curated training is in development, including assignments, private video, and completion reporting for owners.

## What belongs to an agency?

A carrier can be common to several agencies while the name an agent recognizes, the products they offer, and the way they organize their book can differ. Making every variation a platform-admin request would slow down onboarding. Giving every agency its own unrelated copy of a carrier would make the reporting harder to trust.

I designed a shared carrier and product catalog with an agency-specific layer. An owner can hide a carrier, give it a familiar local name, or add a product their agents sell. When an agent submits a sale, the record preserves the carrier name they saw. Another agency using the same carrier keeps its own settings. I made a similar distinction for access. Agents and owners can see their agency’s dashboard. Reviewing corrections and managing the roster require additional authority. The API resolves agency membership and permissions against PostgreSQL, so those rules hold when a request comes from somewhere other than the web form.

## The first dashboard has to be credible

An agency brings history with it. A spreadsheet might call the same carrier by two names, leave a status blank, or refer to an agent whose roster entry has changed. If an upload goes straight into the ledger, the owner’s first dashboard can be wrong before anyone has entered a new sale.

I built the import around an owner-reviewed preview. The owner can inspect the resolved records and address ambiguous rows before they count toward production. At commit time, the server validates the rows again against the current roster and catalog. PostgreSQL writes the sales, the batch status, and the retry record in one transaction. If a row has become invalid, the owner gets the affected rows back. If the commit succeeded but the response was lost, retrying returns the original result. Each imported sale keeps its historical date and its batch of origin.

Sales corrections are a smaller example of the same design. An agent proposes a change with a reason. An owner sees the old and proposed values side by side. If two owners review overlapping batches, the second review skips decisions the first owner already made and continues with the rest.

## Where Moto fits

Moto is the operations assistant I’m developing for Oakline. An agent can start with a request like “record a sale” instead of navigating the catalog. The interesting design question was what to do when the request could mean two different products. Moto narrows the choices to the signed-in user’s catalog and asks for clarification. It hands the selection to the regular sales form, where the agent enters customer details and confirms the record. Those details stay out of the model prompt.

I chose to reuse the application’s typed API for Moto. A second interface can help someone find a record or prepare an action without introducing a second set of permissions or a different definition of a valid sale.

## How I lead delivery

On Oakline I am responsible for both the product decisions and the system that delivers them. I organize work around complete user journeys. For an import, that means the preview in the browser, the authorization check in the API, the database transaction, and a test that retries the commit. That lets me review the feature with a question an agency owner would recognize. If I upload this file twice, does my production total change?

I also built the AWS delivery path and set the operating rules for the coding agents I use. Agents can implement a change and review it from application, data, and reliability perspectives. I reserve approval over changes to production infrastructure. Infrastructure plans identify what will change, database migrations run through the main-branch pipeline, and the web service has a rolling deployment with a rollback circuit breaker. Those are decisions I own alongside the screens an agent sees when they record a policy.
