# WhatsApp integration design

## Existing WhatsApp group (101–500 people)
The platform is a companion management dashboard. It cannot assume that the official WhatsApp Business Platform can join, read, or fully administer an existing large group. Meta's Groups API has eligibility and size limitations.

MVP group workflow:
1. Admin drafts an announcement in the dashboard.
2. An authorized executive reviews and approves it.
3. Dashboard produces a copy-ready post.
4. An authorized group admin manually posts it in the existing group.

## Opt-in private assistant
A separate WhatsApp Business Platform number can provide one-to-one assistance to members who initiate contact and consent to relevant notifications.
- Record consent by notification category.
- Use approved templates where required for business-initiated messages outside the customer service window.
- Provide an opt-out keyword and human escalation.
- Keep the access token and app secret server-side.
- Validate webhook signatures and verify webhook challenge tokens.

## AI boundaries
The assistant answers only from published administrator-approved knowledge. Unknown questions are escalated. It must not reveal member contact details, contribution history, private welfare cases, or moderation evidence.
