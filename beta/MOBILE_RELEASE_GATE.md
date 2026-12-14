# KruGo Live — private beta release gate

## Scope

This is a controlled technical pilot for eligible adult volunteers who are not Russian citizens, using fictional accounts, non-identifying images and synthetic test media. It is not approval for public release, real conversations, public promotion or production personal-data processing. KruGo Meet remains archived separately.

Release under test: https://krugo-beta-tzyr.onrender.com

## Automated gate

- [ ] Latest commit passes the Node syntax, unit and disposable PostgreSQL integration checks.
- [ ] Latest commit passes Chromium layout checks at 320, 393, 768 and 1280 pixels in Russian and English.
- [ ] Synthetic microphone/camera lifecycle tests pass: explicitly consent, join muted, toggle data saver, enable test media and confirm that tracks stop on leave or tab navigation.
- [ ] Render deployment is live and reports healthy. Do not deploy application changes with known failing tests.

Synthetic browser fixtures do not establish native iOS or Android compatibility or real network media delivery.

## Physical device gate

Use two eligible volunteer accounts, with permission, one Android Chrome browser and one iPhone Safari browser (home-screen installation for iOS push). Use fictional usernames and synthetic test content only. Do not include real people, documents, addresses or private conversations in test media or reports.

| ID | Scenario | Expected result |
| --- | --- | --- |
| M01 | Open link, install where supported and reopen | Correct logo and Live interface; no horizontal overflow |
| M02 | Register, sign out, sign back in | Registration safeguards remain; home opens after sign-in |
| M03 | Create a test broadcast with portrait cover | Card appears on both devices, cover crop matches preview |
| M04 | Schedule future room and enable reminder | Upcoming entry and reminder state survive reload |
| M05 | Follow host from creator directory | Following state survives reload and appears in followed filter |
| M06 | Join active room from second phone | Capacity and membership agree across both devices |
| M07 | Send group/private test messages | Delivery and unread counters work; no real personal content |
| M08 | Start synthetic microphone/video after consent | Muted on join; host video only; no automatic device activation |
| M09 | Leave, switch tabs, or background app | Local media tracks stop; explicit rejoin required |
| M10 | Switch Wi-Fi/mobile data, then reconnect muted | Recover if direct connectivity allows; no automatic microphone/camera restart |
| M11 | Complete chess or quiz match | Both devices show consistent state and scores |
| M12 | Opt into phone push; send test and schedule reminder | Notification appears if supported, server awake and permission granted |
| M13 | Cancel scheduled room | Room and reminders disappear |
| M14 | Switch all themes and both languages | Controls remain readable and within viewport |

Record pass/fail/not tested with device model, OS/browser version, network type, scenario ID, and a short synthetic reproduction. Do not include credentials, IP addresses, real identities or private messages. Report through the existing beta feedback control.

## Known constraints

- Free hosting can sleep and delay startup and reminders.
- WebRTC direct peer connections have no TURN relay; some mobile networks may not connect.
- Six concurrent media connections maximum; adaptive caps depend on browser support.
- Actual phone push and social-provider sign-in need separate device verification.
- Existing Android download may not reflect the latest web version; use the live web link for this gate.
- No production release approval or personal-data localization verification is implied.

## Release decision

Proceed only with the restricted technical pilot until the automated gate and physical device gate are satisfied. Record and fix any critical failure, rerun relevant tests, and preserve the private-pilot safeguards.
