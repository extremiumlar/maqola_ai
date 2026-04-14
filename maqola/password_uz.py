"""Django parol validatorlari inglizcha xabarlarini o'zbekchaga aylantirish."""

import re


def translate_password_messages_to_uz(messages: list[str]) -> list[str]:
    return [_translate_one(str(m).strip()) for m in messages]


def _translate_one(s: str) -> str:
    if not s:
        return s

    m = re.match(
        r"This password is too short\. It must contain at least (\d+) characters?\.$",
        s,
        re.IGNORECASE,
    )
    if m:
        n = m.group(1)
        return f"Parol juda qisqa. Kamida {n} ta belgi bo‘lishi kerak."

    m = re.match(r"The password is too similar to the (.+)\.$", s, re.IGNORECASE)
    if m:
        detail = m.group(1).strip()
        return (
            f"Parol shaxsiy ma'lumotlaringizga («{detail}») juda o‘xshash. "
            "Boshqa parol tanlang."
        )

    if re.fullmatch(r"This password is too common\.?", s, re.IGNORECASE):
        return "Bu parol juda keng tarqalgan. Yanada murakkabroq parol tanlang."

    if re.fullmatch(r"This password is entirely numeric\.?", s, re.IGNORECASE):
        return "Parol faqat raqamlardan iborat bo‘lmasligi kerak."

    return s
