# Airport Ops user guide

This guide explains what each page of Airport Ops is for and how to use it during a shift. You don't need any technical knowledge to follow it.

## Contents

1. [What Airport Ops is](#1-what-airport-ops-is)
2. [Signing in and accounts](#2-signing-in-and-accounts)
3. [Finding your way around](#3-finding-your-way-around)
4. [Dashboard](#4-dashboard)
5. [Flights](#5-flights)
6. [Route map](#6-route-map)
7. [Gates and stands](#7-gates-and-stands)
8. [Staff and shifts](#8-staff-and-shifts)
9. [Incidents](#9-incidents)
10. [Analytics](#10-analytics)
11. [Alerts and automation](#11-alerts-and-automation)
12. [Users (administrators only)](#12-users-administrators-only)
13. [Everyday routines](#13-everyday-routines)
14. [Reading the charts](#14-reading-the-charts)
15. [Glossary](#15-glossary)
16. [Common questions](#16-common-questions)

---

## 1. What Airport Ops is

Airport Ops is the airport's shared operations console. Everyone on duty sees the same live picture:

- which flights are arriving and departing, and whether they are on time
- which gate or stand each aircraft uses
- who is on shift and what they are assigned to
- which problems have been reported and who is dealing with them
- the weather, the runway in use and how long passengers are queuing
- how the airport has performed over the past days and weeks

Changes appear for everyone within a second or two. You do not need to refresh the page.

## 2. Signing in and accounts

- Sign in with the email address and password your administrator gave you.
- You stay signed in for about eight hours. After that you are asked to sign in again.
- To sign out, use **Sign out** at the bottom of the side menu. On a phone, open **Menu** first.

There are two kinds of account:

| Role | What they can do |
|---|---|
| **Operator** | Everything needed to run a shift. They can view all pages; add and edit flights, gates, staff, shifts and incidents; and remove shifts. |
| **Admin** | Everything an operator can do, plus delete flights, gates, staff members and incidents, manage user accounts and run the automatic checks on demand. |

If a button you expect is missing, your account is probably an operator account. Ask an administrator.

## 3. Finding your way around

**The side menu** (on a computer) groups the pages:

- *Overview:* Dashboard and Analytics
- *Operations:* Flights, Route map, Gates and stands, Staff and shifts, Incidents
- *System:* Automation, and Users for administrators

**On a phone**, a bar at the bottom of the screen gives one-tap access to Home, Flights, Gates and Incidents. **More** and the **Menu** button open everything else.

**Go to search.** Click **Go to...** at the top of the side menu, or press **Ctrl K** (**Cmd K** on a Mac). You can also press **/** when you are not typing in a box. Type part of a page name, such as "staff", "map" or "delays", and press Enter.

**Top bar:**

- **Live** means the screen is receiving updates. If it says *Reconnecting*, the connection dropped for a moment and will come back by itself. Anything missed is caught up when it does.
- The **sun and moon** switch between the light and dark themes. The dark theme is easier on the eyes in a dim control room. The same switch is at the bottom of the side menu.
- **Alerts** opens the list of warnings (see [section 11](#11-alerts-and-automation)). The number shows how many have not been acknowledged yet.

**Forms** open in a panel. Press **Esc** or click outside the panel to close it without saving.

## 4. Dashboard

The Dashboard is the first page you see. It answers the question *"What is happening right now?"* Work down it from top to bottom.

1. **Headline numbers.** These are: flights today (with how many are delayed or cancelled), gates in use, staff on shift now, and open incidents. Click any of them to go to that page.
2. **Conditions now.** This is the latest weather reading in plain words:
   - **Runway in use** is chosen by the wind direction, because aircraft take off and land into the wind.
   - **Wind** is given as the direction it blows from, in degrees, and its speed in knots. For example, "223° at 10 kt". Gusts are shown when they occur.
   - **Visibility.** Below 5 km, arrivals may be slowed.
   - **Cloud base, temperature, pressure (QNH) and conditions** are also shown.
3. **Queue waits** shows how long passengers are currently waiting at check-in, security and immigration, compared with each target. A bar marked **Near target** or **Over target** needs attention. Consider opening extra lanes or counters.
4. **Last 7 days** shows the on-time rate, average delay, number of flights and how long incidents take to resolve. Each comes with a small trend line and the change against the week before. The words "better" or "worse" tell you which way it moved.
5. **Movements by hour, today** shows how many aircraft arrive and depart each hour. The current hour is in bold.
6. **Busiest gates, today** shows how much of the day each gate is occupied.
7. **In the air now** is a small globe showing aircraft currently flying to or from the airport, with a list of the flights next to land.
8. **Today's flights by status** is a single bar split into scheduled, delayed, boarding, departed, arrived and cancelled.
9. **Shift briefing.** Press **Generate briefing** for a short written summary of the situation, the main risks and suggested actions. It is produced by AI, so check it before acting on it. If the button is unavailable, AI features are switched off on the server. A note under the title says which AI wrote it. *Demo model* means a free trial model is in use until the main AI (Claude) is connected; its briefings are less reliable.
10. **Upcoming movements and open incidents** are the next flights and the problems still being worked on.

## 5. Flights

The Flights page is the schedule of arrivals and departures, and where you keep it up to date.

**Finding a flight**

- Use **Search** to look up a flight number, airline or city.
- Narrow the list by **date**, **direction** (arrivals or departures) and **status**. **Clear filters** resets them.
- Times show the scheduled time. If the flight is running late, the new estimated time appears next to it, with the original crossed out.

**Adding a flight**

1. Click **New flight**.
2. Fill in the flight number (for example TG305), airline, direction, status, where it comes from and goes to, and the scheduled time.
3. Optionally, choose a **gate or stand**.
4. Click **Save**.

**Updating a flight** (delays, boarding, departure, gate change)

1. Click **Edit** on the flight.
2. Change what has changed:
   - For a delay, set **Status** to *Delayed* and enter the new **Estimated** time.
   - When boarding starts, set the status to *Boarding*.
   - Once it has gone or landed, set it to *Departed* or *Arrived*.
   - To move it, choose a different **Gate or stand**.
3. Click **Save**. Everyone's screens update straight away.

**Gate clashes are blocked.** A departure occupies its gate for about an hour before its time, and an arrival for about an hour after. If you choose a gate that is already taken in that window, closed or under maintenance, the app refuses and tells you why. Choose another gate, or move the other flight first.

**Download CSV** saves the list you are looking at as a spreadsheet file.

**Deleting** a flight is for administrators only. If a flight will not operate, set its status to **Cancelled** rather than deleting it. That keeps the record for reports.

## 6. Route map

The Route map shows where the airport's airlines fly and which aircraft are in the air.

- **The globe.** Lines are routes; thicker lines carry more flights. The white dot is our airport. Yellow aircraft are flights in the air, and the dotted line behind each one is its track.
- **Moving the globe:**
  - Drag to turn it.
  - Use **Zoom in** and **Zoom out** to change the zoom.
  - **Our network** returns to our routes.
  - **Whole globe** shows the full Earth turning slowly.
- **Selecting an aircraft.** Click an aircraft to see its flight number, route, progress and landing time. The globe turns to bring it into view, and the other aircraft fade.
- **Live or Replay today.** *Live* shows the situation now. *Replay today* lets you drag a time slider, or press **Play**, to watch the day's traffic. This is useful for handovers and debriefs.
- **Period** (7, 14 or 30 days) sets which flights count towards the route lines and the airline figures.
- **Below the map:**
  - a list of aircraft in the air
  - a routes table
  - a card for each airline, showing its flights, on-time rate and average delay
  - click an airline to show only its routes

## 7. Gates and stands

The Gates and stands page lists every gate (with a jet bridge) and stand (an open parking position on the apron).

- Each card shows the gate's **status**: *Available*, *Maintenance* or *Closed*. It also lists the flights still to use it today, or *No more flights today*.
- **Gate utilisation, today** shows how much of the day each gate is busy. It helps you spread the load and spot gates free for a late change.
- **Taking a gate out of service.** Click **Edit** and set the status to *Maintenance* or *Closed*. No new flights can be assigned to it until it is *Available* again. Remember to move any flights already assigned to it.
- **New gate** adds a gate or stand. Deleting one is for administrators only.

## 8. Staff and shifts

This page holds the staff directory and the roster.

**Staff directory**

- Search by name or employee ID. Each person shows their role and whether they are *On shift* or *Off duty* now.
- The roles are ground crew, check-in, security, maintenance and operations.
- **New staff member** adds a person: employee ID, full name, role and phone number.
- Untick **Active** for someone who has left or is on long leave. They stay in the records but are not offered for new assignments.

**Shift timeline**

- Pick a **date** to see everyone's shifts as bars across the day.
- **Add shift** books a shift: choose the staff member, start and end time, and optionally a **flight** they are assigned to, plus notes.
- **The app prevents double-booking.** One person cannot have two shifts that overlap, and the end time must be after the start time. If you see a message about an existing shift, adjust the times or choose someone else.

**Coverage by role and hour, today**

- A grid shows how many people of each role are on duty each hour. Darker squares mean more people. Empty squares are hours with nobody in that role.
- Check it at the start of the day for gaps, such as no security staff for the early departures.

## 9. Incidents

An incident is any operational problem or task that needs someone to deal with it. Examples are a jet bridge fault, an unattended bag, a baggage belt stoppage or a delayed flight that needs action.

**Reporting an incident**

1. Click **Report incident**.
2. Give it a short **title**, such as "Jet bridge fault at A4", and a description of what you saw.
3. Choose the **category**: maintenance, security, delay, baggage, safety or other.
4. Choose the **priority**: low, medium, high or critical.
5. Optionally link the **related flight** and **related gate**, and **assign** it to a staff member.
6. Click **Save**.

**Suggest with AI** (when it is switched on) reads your title and description. It proposes a category, a priority and next steps. Nothing changes until you accept it, and you should always review the suggestion before saving.

**Working through incidents**

- The tabs filter the list: **Active** (everything not yet resolved), **Open**, **In progress**, **Resolved** and **All**. You can also filter by priority.
- The panel at the top shows open incidents, those reported over the last 14 days, how long incidents take to resolve, and **open incidents with nobody assigned**. Aim to keep that last number at zero.
- As work progresses, set the status to **In progress** and then **Resolved**. The page records how long each incident was open and how long it took to resolve.
- If a high or critical incident is left unassigned for ten minutes, the automatic checks raise an alert (see [section 11](#11-alerts-and-automation)).

## 10. Analytics

Analytics shows how the airport has been performing. Choose a **period** of 7, 14, 30 or 90 days at the top; it applies to every chart on the tab. The tabs are:

**Overview**

- Flights, on-time rate, average delay, cancellations, incidents reported and time to resolve.
- Each figure is compared with the period before.
- Charts show flights per day by outcome, delays by airline and by hour, the busiest routes, and incidents by day and category.

**Flights and delays**

- **Delay distribution:** how many flights were 0 to 4 minutes late, 5 to 14, and so on. Most flights should be in the first two bars.
- **Delay causes:** minutes lost by cause, such as late inbound aircraft, ground handling, weather or air traffic control. This shows where improvement would save the most time.
- **Delay by scheduled time of day:** one dot per flight. The dashed line is the 15-minute on-time limit. Dots rising through the afternoon mean delays are spreading from one flight to the next.
- **Turnaround time against departure delay:** whether short ground times lead to late departures.
- **Average delay by day of week.**

**Passengers**

- Passengers per day, and a typical day hour by hour. Use the typical day to plan counters, security lanes and baggage reclaim staff.
- **Load factor by airline:** how full their aircraft are.
- **Aircraft types:** larger aircraft need wide-body stands and longer turnarounds.
- **Passengers against checked bags:** international flights carry more bags per passenger.

**Airside** (the runway, taxiways and apron)

- The latest weather reading and runway in use.
- **Movements by hour:** take-offs and landings per hour on an average day and on the busiest day, compared with the runway's capacity of 12 per hour.
- **Taxi time by hour:** minutes between stand and runway. Rising taxi-out times mean queues at the holding point.
- **Runway use:** how often each runway direction was used.
- **Traffic against taxi-out time**, and **wind against delay**: these show how congestion and storms affect operations.
- **Wind** and **visibility** over the last 72 hours, and hours spent in each weather condition.

**Terminal** (check-in, security and immigration)

- **Wait time through the day**, with the dashed target lines: 20 minutes for check-in, 15 for security and immigration. Peaks above the line show where to add staff.
- **Longest wait each day**, and the spread of all wait readings.
- **Passengers per hour against wait:** queues stay short until a checkpoint gets close to its capacity, then grow quickly. This chart shows where that point is.

## 11. Alerts and automation

The app runs a set of automatic checks every minute and raises an alert when something needs attention:

| Check | When it alerts |
|---|---|
| **Overdue flights** | A flight is more than 15 minutes past its time and has not departed or arrived. A scheduled flight in that state is marked *Delayed* automatically. |
| **Flights without a gate** | A flight in the next two hours has no gate or stand. |
| **Shift reminders** | A shift starts within 30 minutes. |
| **Unassigned urgent incidents** | A high or critical incident has had nobody assigned for 10 minutes. |

- New alerts pop up briefly in the corner of the screen. Critical ones stay until you close them.
- Click **Alerts** in the top bar to see them. **Open** takes you to the flight, gate, shift or incident concerned.
- Press **Acknowledge** once you are dealing with an alert, so colleagues know it is in hand. The list then shows who acknowledged it and when. **Acknowledge all** clears the list in one go.
- The **Open** and **All** switch shows only alerts not yet acknowledged, or every recent alert.
- If your airport has set it up, alerts can also be sent to a Slack channel or by email.

The **Automation** page lists each check, when it last ran and what it found. An administrator can press **Run all rules now** to run them immediately, rather than waiting for the next minute.

## 12. Users (administrators only)

The Users page manages who can sign in.

- **New user** creates an account: name, email, starting password and role (operator or admin). Give the person their details securely and ask them to keep their password private.
- **Edit** changes someone's name or role.
- The **Access** tick box in the list switches an account on or off. Untick it as soon as someone leaves.
- Each person should have their own account. Never share accounts.

## 13. Everyday routines

**Start of shift (about 10 minutes)**

1. **Dashboard:** read the headline numbers, Conditions now and Queue waits.
2. Press **Generate briefing** if AI is available, and read the risks.
3. **Alerts:** deal with and acknowledge anything still open.
4. **Flights:** filter to today and check for delays, cancellations and flights without a gate.
5. **Staff and shifts:** check today's coverage grid for gaps.
6. **Incidents:** make sure every active incident has someone assigned.

**A flight is delayed**

1. Edit the flight: set the status to *Delayed* and enter the new estimated time.
2. Check its gate is still free at the new time. If the app reports a clash, move it to another gate.
3. If staff were assigned to it, check their shift still covers the new time.
4. If the delay needs follow-up, report an incident with the category *Delay* and link the flight.

**A gate becomes unusable**

1. Edit the gate and set its status to *Maintenance* or *Closed*.
2. Open **Flights**, filter by that gate, and move each flight to another gate.
3. Report a *Maintenance* incident linked to the gate and assign an engineer.

**Bad weather approaching**

1. Watch **Conditions now** for gusts, falling visibility or thunderstorms.
2. In **Analytics, Airside**, wind against delay shows how much past storms delayed flights. Expect taxi times and delays to rise.
3. Brief ground crew. Report a *Safety* incident if apron work must stop.

**Queues building**

1. On the Dashboard, a checkpoint shows **Near target** or **Over target** in Queue waits.
2. Open **Staff and shifts** and find available security or check-in staff.
3. Add a shift or reassign people to open more lanes or counters.

**Handover at end of shift**

1. Resolve or update every incident you worked on, and assign any that are still open.
2. Use **Route map, Replay today** or the Dashboard to walk the next shift through the day.
3. Generate a fresh briefing for the incoming team if AI is available.

## 14. Reading the charts

- **Hover** (or tap on a phone) over any bar, line or dot to see its exact values. With the keyboard, click the chart and use the left and right arrow keys.
- **Show table** switches any chart to a plain table of its numbers. **Download CSV** saves them for use in Excel or Google Sheets.
- **Colours** always come with a key (legend) above the chart. The same thing keeps the same colour everywhere; arrivals are always the first colour, for example.
- **Dashed lines** are targets or limits, such as the 15-minute on-time limit or a queue target.
- **Scatter charts** (clouds of dots) compare two things, one dot per flight or per hour. A sloping line through the dots shows the overall trend. The sentence under the chart says how strong the link is: none, weak, moderate or strong.

## 15. Glossary

| Term | Meaning |
|---|---|
| **Apron** | The area where aircraft park, load and refuel. |
| **Arrival / departure (ARR / DEP)** | A flight landing at, or taking off from, this airport. |
| **Estimated time** | The latest expected time for a delayed flight. |
| **Gate** | A parking position with a jet bridge to the terminal. |
| **Stand** | An open parking position; passengers walk or are bussed. |
| **Load factor** | The share of seats filled with passengers. |
| **Movement** | One take-off or one landing. |
| **On time** | Within 15 minutes of the scheduled time. |
| **QNH** | The air pressure setting pilots use for altitude, in hectopascals (hPa). |
| **Reactionary delay** | A delay caused by the aircraft arriving late from its previous flight. |
| **Runway 03 / 21** | The same runway used in opposite directions, named after its compass heading (030° and 210°). |
| **Taxi out / taxi in** | Time from the stand to take-off, and from landing to the stand. |
| **Turnaround** | Time an aircraft spends on the ground between arriving and departing. |
| **90th percentile** | The value that 9 out of 10 readings are at or below. A fair picture of a "bad but normal" day. |

## 16. Common questions

**The screen says "Reconnecting".**
The live connection dropped, usually because of a network blip or a server restart. It reconnects by itself within a few seconds and catches up on anything missed. If it stays that way, refresh the page.

**I can't assign a gate.**
The gate is either taken by another flight within about an hour of this one, or it is closed or under maintenance. The message tells you which. Choose another gate or move the other flight.

**I can't add a shift.**
That person already has a shift overlapping those times, or the end time is before the start time.

**A button I need is missing.**
Deleting records and managing users are for administrators only. Ask an administrator, or set a flight to *Cancelled* or an incident to *Resolved* instead of deleting it.

**Generate briefing or Suggest with AI is greyed out.**
AI features are switched off on the server. Everything else works normally.

**The briefing says "Demo model".**
The airport is using a free trial AI model until the main one (Claude) is connected. Its answers are less reliable, so check them carefully.

**The numbers look wrong.**
Check the period selected at the top of Analytics. Today's figures only count flights that have already operated. Use **Show table** to see the exact numbers behind any chart.
