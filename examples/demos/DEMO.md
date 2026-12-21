# Demo sequences

Each folder holds matched 960 × 600 PNG frames in order. Import a folder into Afterimage in filename order.
Action positions are pixel coordinates in the 960 × 600 frame, measured at the centre of the target.
Frames are captured from offline synthetic sites; all names, data and cards are invented.

## More offline guides

Download a ZIP and open Afterimage.html, or import its numbered screenshots to make your own guide.
Each pin marks the action leading to the next screen. The final screen has no forward action.

| Workflow | Steps | ZIP | PNGs |
|---|---:|---|---|
| Analytics dashboard | 8 | [Guide](analytics-dashboard.zip) | [Screenshots](analytics-dashboard/) |
| App settings | 7 | [Guide](app-settings.zip) | [Screenshots](app-settings/) |
| Document editing | 8 | [Guide](document-editing.zip) | [Screenshots](document-editing/) |
| Email configuration | 8 | [Guide](email-configuration.zip) | [Screenshots](email-configuration/) |
| Team onboarding | 8 | [Guide](team-onboarding.zip) | [Screenshots](team-onboarding/) |
| Travel reservation | 8 | [Guide](travel-reservation.zip) | [Screenshots](travel-reservation/) |
| Workspace setup | 50 | [Guide](workspace-50.zip) | [Screenshots](workspace-50/) |

## calendar-booking

Import `calendar-booking/01.png` to `calendar-booking/07.png`.

- 01. Starting screen with nothing selected. Start.
- 02. Pick Tuesday 22 December to show the times. Click `[data-day="22"]` at (106, 303).
- 03. Choose the 14:00 slot. Click `[data-slot="14:00"]` at (655, 192).
- 04. Change the length to 90 minutes. Click `[data-len="90"]` at (573, 322).
- 05. Confirm: a toast appears and the summary clears. Click `#confirm` at (842, 433).
- 06. Open My bookings: the whole screen changes. Click `button[data-view="list"]` at (876, 31).
- 07. Cancel the Wednesday 23 December session. Click `[data-cancel="1"]` at (867, 221).

## checkout-order

Import `checkout-order/01.png` to `checkout-order/09.png`.

- 01. Cart with three items. Start.
- 02. Raise the mug quantity to three. Click `[data-inc="0"]` at (488, 173).
- 03. Remove the candle from the cart. Click `[data-rm="2"]` at (554, 304).
- 04. Continue to shipping: the whole screen changes. Click `[data-go="ship"]` at (783, 231).
- 05. Type the name for delivery. Click and type into `#name` at (321, 213): “Ana Reyes”.
- 06. Choose Express shipping. Click `[data-ship="exp"]` at (321, 386).
- 07. Continue to payment. Click `[data-go="pay"]` at (783, 259).
- 08. Enter a test card number. Click and type into `#card` at (321, 213): “4242424242424242”.
- 09. Place the order: the confirmation replaces the form. Click `[data-place]` at (783, 259).

## launch-board

Import `launch-board/01.png` to `launch-board/06.png`.

- 01. Board with five cards. Start.
- 02. Open the Pricing page copy card. Click `[data-card="3"]` at (330, 152).
- 03. Move it to Done. Click `[data-move="3"]` at (811, 190).
- 04. Type a comment in the panel. Click and type into `#comment` at (783, 286): “Shipped in v2”.
- 05. Press Enter to post the comment. Press Enter.
- 06. Filter to Mira's cards only. Click `#mine` at (894, 30).
