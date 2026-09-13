# Wafly

Unified WhatsApp automation for Wafly Official and Flex providers.

Nobody writes a paragraph on WhatsApp. People send `hi`, then `you there?`, then
`how much is it?` — three separate webhooks, so an agent replies three times and
the first two replies were written before the person finished asking. Half the
time the real question arrives as a voice note, which an LLM cannot hear at all.

Wafly solves both in the pipe: consecutive messages from the same person are
delivered as **one** event, and voice notes arrive already transcribed.

## Unified Product API actions

Use these actions with the **Unified Product API** connection. They work with
canonical contacts and conversations across Official and Flex without changing
the provider chosen for the connection.

| Action | What it does |
|---|---|
| Get Provider Capabilities | Reads the server-declared capability matrix for one connection |
| List Contacts | Lists canonical contacts with optional account-safe filters |
| Get Contact | Reads one contact, lists, custom fields and consent timeline |
| Create or Update Contact | Upserts the connection identity, profile, tags, lists, custom fields and consent |
| List Conversations | Lists Official and Flex conversations in one shape |
| List Conversation Messages | Reads one conversation's messages and delivery state |
| Check Conversation Eligibility | Explains whether text or template can be sent now |
| Send Conversation Text | Preflights and sends text with a caller-supplied idempotency key |
| Send Conversation Template | Preflights and sends one approved Meta template revision |

Text and template actions first call the eligibility endpoint. A blocked service
window, unresolved contact, disabled runtime or provider mismatch stops the flow
before the send. Wafly never silently changes from Official to Flex or from Flex
to Official.

## Flex / Instance actions

Use these legacy bridge actions with the separate **Flex / Instance**
connection. Existing flows and credentials remain compatible.

| Action | What it does |
|---|---|
| Send Text Message | Text to a number or group |
| Send Media | Image, video, audio or PDF |
| Send Poll | Poll with two or more options |
| Create Group | New group with participants |
| Check Numbers on WhatsApp | Which numbers in a list have WhatsApp |
| Get Instance Status | Whether the instance is connected |
| Configure Message Buffer | Group split messages into one event |
| Configure Audio Transcription | Transcribe incoming voice notes |

The last two are **instance-level settings** — run once, not per message.

## Flex trigger

**New Flex Message Received** — fires on every inbound message, already grouped and
transcribed when those settings are on.

The current public Wafly contract does not register outbound webhooks through
an API. After enabling the trigger, copy the webhook URL from Activepieces and
paste it in the Wafly dashboard under **Instance → Webhooks**. It is a one-time
step.

The unified Official conversation API currently has no customer-facing outbound
webhook registration contract, so this piece does not claim an Official event
trigger. Official events continue to enter Wafly through its durable Meta inbox.

### Securing the trigger

The flow webhook URL is a public endpoint. Anyone who learns it can POST a body
and drive the rest of your flow. Two layers, and it is worth being clear about
what each one is worth:

- **Webhook Secret** (optional field on the trigger). When filled, every
  delivery is verified with HMAC-SHA256 against the `X-Hub-Signature-256`
  header, compared in constant time. This is real authentication — a forged
  request without the secret is dropped.
- **Instance match** (always on). Events whose `instanceId` does not match the
  connection are discarded. This is *not* authentication: someone who knows your
  instance name still gets through. It only removes stray traffic.

**With no secret configured, the URL itself is the only thing protecting the
trigger — treat it as a credential.** If your Wafly deployment does not yet
expose a per-instance webhook secret, leave the field empty and keep the URL
private.

## Connections

Credentials are intentionally separate. Selecting the wrong connection type
fails with an actionable error; credentials are never reused as a fallback.

### Unified Product API

The connection contains only a Wafly Bearer session access token. Activepieces
stores Secret Text connections encrypted. Each action also has a **Product API
Environment** selector: Production is the default, and Staging is available for
testing.

Only `https://wafly.com.br/api-managment` and
`https://staging.wafly.com.br/api-managment` are accepted. The current Wafly
backend does not expose a dedicated service-token contract. When the session
token expires, replace it in the Activepieces connection. Email and password
are never stored by this piece.

### Flex / Instance

Get these from [wafly.com.br](https://wafly.com.br):

| Field | Where |
|---|---|
| Base URL | `https://wafly.com.br/api-bridge-whats` (default) |
| Client Token | Dashboard → Security |
| Instance | The instance name |
| Instance Token | That instance's token |

Free 3-day trial, no card. Connect by QR Code.

## Audio transcription uses your own OpenAI key

The cost lands on your own OpenAI account and Wafly charges nothing on top. The
key is never returned by the Wafly API. Set a monthly cap so it cannot run away
— and if the cap is hit or the provider refuses, **the message still arrives**,
only without the transcript. Nothing is dropped.
