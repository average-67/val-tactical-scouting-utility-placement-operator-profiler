def tag(name: str) -> str:
    words = [w for w in name.replace("(", " ").split() if w[0].isalnum()]
    return ("".join(w[0] for w in words[:3]) if len(words) > 1 else name[:3]).upper()


def league(event: str) -> str:
    return event.split(" - ", maxsplit=1)[0]
