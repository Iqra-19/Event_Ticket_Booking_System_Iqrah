# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Customers browse upcoming events, compare dates and prices, book tickets, and manage their bookings.
- Admins publish and edit events, manage available seats, and remove events when their booking history permits it.
- Customer and admin workflows have equal design priority.

## Product Purpose

Evently is a ticket reservation app that lets customers reserve a quantity of tickets against live inventory and gives admins a dedicated way to manage the event catalog and seats.

## Operating Context

Evently is a desktop and mobile web app for the Incubyte assessment. The existing React frontend uses Express and PostgreSQL. The assessment evaluates the working customer and admin flows, responsive design, and test evidence.

## Capabilities and Constraints

- The event catalog shows upcoming events and supports filters for name, venue, category, date, and price.
- Booking requires an authenticated session and available seats. The booking stores the original purchase total. An owner may cancel before the event starts, which restores seats and retains the record in My Bookings.
- Event creation, editing, deletion, and seat additions require the admin role. Booking history protects an event from deletion.
- The current scope is ticket reservations, with payments, refunds, and assigned seating outside the approved requirements. Prices are displayed in INR.

## Brand Commitments

Use Evently as the app name. The supplied Evently reference guides the redesign.

## Evidence on Hand

The shipped features and their verification evidence are linked in [the feature tracker](specs/FEATURES.md). The supplied Evently reference is a visual brief. The event names, prices, availability, and account details shown there are illustrative.

## Product Principles

- Make the next action apparent for each role.
- Keep event timing, price, and availability visible when customers decide whether to book.
- Make the result of booking, cancellation, and inventory changes clear.
