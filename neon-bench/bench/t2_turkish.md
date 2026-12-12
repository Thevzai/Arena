You write player-facing text for a Turkish mobile game about a used-car trader ("al-satçı") who buys and sells cars, haggles in a neighbourhood coffee house (kahvehane) and slowly grows into a gallery owner. Tone: warm, street-smart, everyday spoken Turkish from Anatolia and Istanbul; short lines that fit a phone screen; no slang that mocks a region, a name or looks. Brands and people are fictional.

Write a CSV with the header `keys,tr` and exactly these 8 keys, one row each, in this order:

1. `bargain_counter`: the seller makes a counter-offer of `{amount}` (keep the placeholder exactly).
2. `bargain_walkaway`: the seller gets offended by a too-low offer and leaves.
3. `bargain_accept`: the deal is closed at `{amount}`.
4. `tea_refused`: the tea seller (çaycı) says you already had your tea today, come back tomorrow.
5. `rumor_heard`: someone at the table whispers that a `{car}` will go up for sale cheaply soon.
6. `loan_overdue_title`: short title (max 4 words) for an overdue loan warning.
7. `loan_overdue_body`: one or two sentences: the loan is overdue and `{fee}` is added every morning.
8. `inspection_warning`: the mechanic warns that the car's odometer may have been rolled back.

Rules:
- Valid CSV. Any value containing a comma must be wrapped in double quotes. At least three of your values should naturally contain a comma.
- Each value at most 90 characters.
- Use the Turkish characters correctly (ç, ğ, ı, İ, ö, ş, ü).
- Output only the CSV inside one ```csv fenced block, then nothing else.
