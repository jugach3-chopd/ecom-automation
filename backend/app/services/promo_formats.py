"""Formulas of videos that spread: why people stop, and the order of the scenes.

A formula is an idea that anyone may use. The words and scenes are written from the seller's own product.
"""

import re

from app.services.expert_notes import benefit, josa, notes_for

# (key, name, title pattern, why people stop and stay). The first match wins, so the specific ones come first.
_TABLE = [
    ("gift", "선물 고민 해결형", r"선물", "내가 쓸 물건이 아니라 선물을 고르는 사람을 부릅니다. 실패하면 안 된다는 마음이 커서 끝까지 봅니다."),
    ("warning", "사기 전 경고형", r"사지 ?마|후회|절대|주의|호구|속지|실수|모르면|충격|비추", "손해를 피하고 싶은 마음을 건드립니다. 무엇을 잘못하고 있는지 확인하려고 멈춥니다."),
    ("compare", "나란히 비교형", r"비교|\bvs\b|차이|대결", "둘 중 무엇이 나은지 결과가 궁금해 끝까지 봅니다."),
    ("value", "가격 따져보기형", r"가성비|\d ?만 ?원|\d{3,}원|저렴|최저가|싼|가격", "이 값을 낼 만한지 대신 따져 줍니다. 사기 직전인 사람이 많이 봅니다."),
    ("list", "골라 정리형", r"TOP ?\d|BEST ?\d|순위|\d+ ?(?:가지|개|종|위|선)|추천", "고르는 수고를 덜어 줍니다. 볼 것을 몇 가지로 추려 주면 끝까지 보고, 살 때 다시 보려고 저장합니다."),
    ("howto", "쓰는 법 공개형", r"방법|사용법|꿀팁|하는 ?법|세척|관리|정리|설정", "사지 않아도 바로 써먹을 정보를 줍니다. 저장과 공유가 많이 나옵니다."),
    ("review", "직접 확인형", r"후기|리뷰|써보|써 ?본|써봤|사용기|언박싱|테스트|실험|해봤|사봤", "말이 아니라 확인하는 장면을 보여 줍니다. 결과가 나올 때까지 보게 됩니다."),
    ("question", "궁금증 해결형", r"\?|왜 |어떤|일까|할까|까요", "답이 궁금해서 넘기지 못합니다. 평소에 궁금했지만 찾아보지 않은 질문일수록 잘 멈춥니다."),
    ("empathy", "내 얘기 공감형", r"$^", "겪어 본 불편을 먼저 보여 줘서 자기 얘기라고 느낍니다. 광고라는 느낌이 늦게 듭니다."),
]
FORMATS = {key: {"name": name, "pattern": pattern, "why": why} for key, name, pattern, why in _TABLE}
# The three standard scripts, when the seller's own numbers show that one of them sells.
OF_TYPE = {"pain": "empathy", "proof": "review", "guide": "list"}


def format_of(title: str) -> str:
    # Hashtags are for search. They say little about how the video opens.
    spoken = re.sub(r"#\S+", "", title)
    return next((k for k, f in FORMATS.items() if re.search(f["pattern"], spoken, re.I)), "empathy")


def _last(text: str) -> str:
    return re.split(r"(?<=[.!?])\s+", text)[-1]


def _first(text: str) -> str:
    return re.split(r"(?<=[.!?])\s+", text)[0]


def write_format(key: str, name: str, core: str, usps: list[str], price: int, plan: dict, story: str) -> tuple[list[tuple[str, int, str, str, str]], str]:
    """([(role, seconds, overlay, narration, screen)], caption body) for the seller's product."""
    notes = notes_for(name)
    checks, howto = notes["checklist"], notes["howto"]
    pains = [p["pain"] for p in plan["pains"]]
    worry = (plan["worries"] or [{"worry": notes["qa"][0]["question"], "answer": notes["qa"][0]["answer"]}])[0]
    points = [{"head": u, "body": (benefit(u)["desc"].partition(". ")[2] or "")} for u in usps[:3]] or [{"head": c["title"], "body": _first(c["desc"])} for c in checks]
    has = bool(usps)
    it = josa(core, "을를")
    close = ("행동 유도", 4, "자세한 건 상세페이지에", f"{f'가격은 {price:,}원입니다. ' if price else ''}자세한 정보는 상세페이지에서 확인해 보세요.", "제품을 화면 가운데 두고, 손가락으로 아래 링크 자리를 가리킨다")
    show = [("증거", 5, p["head"], _last(p["body"]) or f"{p['head']}, 화면으로 직접 확인해 보세요.", f"끊지 않고 한 번에 찍는다. {p['head']}: 손으로 직접 해 보이는 장면") for p in points]
    brand = [("믿음", 4, "누가 만들었을까요", story, "만드는 곳이나 만드는 사람의 손을 보여 준다. 없으면 포장하는 장면")] if story else []

    if key == "gift":
        scenes = [
            ("멈추게 하기", 3, f"{core} 선물, 실패 안 하려면", "선물은 내 취향대로 고르면 꼭 실패하더라고요.", "포장지 위에 물건 몇 개를 놓고 망설이는 손을 위에서 찍는다"),
            ("공감", 4, "받고 안 쓰면 속상하죠", f"받는 분이 {plan['target']['moment']}을 떠올려 보세요.", "서랍 속에 쓰지 않고 넣어 둔 물건을 꺼내 보인다"),
            ("기준", 5, f"선물이라면 {checks[0]['title']}부터", _first(checks[0]["desc"]), f"{josa(checks[0]['title'], '을를')} 확인하는 손을 가까이 찍는다"),
            *show[:2], *brand,
            ("마무리", 4, "자주 쓸 사람이 떠오르나요?", "그 사람이 매일 쓸 모습이 떠오르면 좋은 선물입니다.", "포장한 제품을 두 손으로 건넨다"), close]
        caption = f"{core} 선물, 이것만 확인하세요.\n\n" + "\n".join(f"✔ {c['title']}: {_first(c['desc'])}" for c in checks) + "\n\n누구에게 줄 선물인가요? 댓글로 알려 주시면 같이 골라 드릴게요."
    elif key == "warning":
        scenes = [
            ("멈추게 하기", 3, f"{core}, 그냥 사면 후회합니다", "사기 전에 딱 하나만 확인하세요.", "결제 버튼을 누르려는 손을 다른 손이 멈춘다"),
            ("손해 보여 주기", 4, pains[0], f"{pains[0]}. 이런 불편이 쌓이면 결국 안 쓰게 됩니다.", "불편이 일어나는 순간을 그대로 찍는다"),
            ("이유", 5, f"{josa(checks[0]['title'], '을를')} 안 봐서입니다", _first(checks[0]["desc"]), f"{josa(checks[0]['title'], '을를')} 자나 손으로 확인하는 모습을 가까이 찍는다"),
            ("기준", 5, f"{checks[1]['title']}도 꼭 보세요", _first(checks[1]["desc"]), "확인할 곳에 동그라미를 쳐서 보여 준다"),
            *show[:2], *brand, close]
        caption = f"{core} 사기 전에 이것부터 보세요.\n\n" + "\n\n".join(f"❗ {c['title']}\n{c['desc']}" for c in checks) + "\n\n사고 나서 후회한 경험이 있나요?"
    elif key == "compare":
        scenes = [
            ("멈추게 하기", 3, f"{core}, 뭐가 다를까?", "겉으로 보면 다 비슷합니다. 그래서 기준을 놓고 비교해 봅니다.", "비슷한 물건 두 개를 나란히 놓는다. 다른 제품의 상표는 가린다"),
            *((f"비교 {i}", 5, f"{i}. {c['title']}", _first(c["desc"]), f"두 개를 같은 각도로 놓고 {josa(c['title'], '을를')} 번갈아 보여 준다") for i, c in enumerate(checks, 1)),
            ("결과", 5, "우리 제품은 이렇습니다", ", ".join(usps[:3]) + ". 이 기준에 맞춰 직접 확인해 보세요." if has else "내게 중요한 기준이 무엇인지 먼저 정해 보세요.", "비교한 기준을 이 제품에서 하나씩 짚는다"),
            *brand, close]
        caption = f"{core} 비교할 때 보는 기준입니다.\n\n" + "\n".join(f"{i}. {c['title']}: {_first(c['desc'])}" for i, c in enumerate(checks, 1)) + "\n\n여러분은 몇 번이 가장 중요한가요?"
    elif key == "value":
        scenes = [
            ("멈추게 하기", 3, f"{price:,}원, 낼 만할까?" if price else f"{core}, 얼마짜리를 사야 할까?", "싸다고 샀다가 또 사면 그게 더 비쌉니다.", "가격이 적힌 종이를 제품 옆에 놓는다"),
            ("손해 보여 주기", 4, pains[1], f"{pains[1]}. 이러면 싸게 사도 손해입니다.", "안 쓰고 쌓아 둔 물건을 보여 준다"),
            *show,
            ("따져 보기", 5, "며칠이나 쓸까요?", f"이틀에 한 번씩 1년을 쓰면 한 번에 {max(1, round(price / 180)):,}원꼴입니다." if price else "가격을 쓰는 횟수로 나눠 보면 답이 나옵니다.", "달력에 쓰는 날을 표시한다"),
            *brand, close]
        caption = f"{core}, 가격만 보고 고르면 놓치는 것들입니다.\n\n" + "\n".join(f"✔ {p['head']}" for p in points) + "\n\n얼마까지 낼 수 있나요? 댓글로 알려 주세요."
    elif key == "question":
        asks = (plan["worries"] + [{"worry": q["question"], "answer": q["answer"]} for q in notes["qa"]])
        asks = list({a["worry"]: a for a in asks}.values())[:3]
        scenes = [
            ("멈추게 하기", 3, asks[0]["worry"], "사기 전에 가장 많이 망설이는 질문부터 답해 드릴게요.", "질문을 화면 가득 크게 띄우고 제품은 뒤에 흐리게 둔다"),
            ("첫 번째 답", 6, "답부터 말하면", asks[0]["answer"], "답이 되는 장면을 끊지 않고 보여 준다"),
            *((f"질문 {i}", 6, a["worry"], a["answer"], "질문 카드를 넘기고 바로 답이 되는 장면으로 넘어간다") for i, a in enumerate(asks[1:], 2)),
            *show[:1], *brand, close]
        caption = f"{core} 사기 전에 궁금한 것, 모아서 답했습니다.\n\n" + "\n\n".join(f"Q. {a['worry']}\nA. {a['answer']}" for a in asks) + "\n\n더 궁금한 점은 댓글로 남겨 주세요. 다음 영상에서 답해 드릴게요."
    elif key == "howto":
        scenes = [
            ("멈추게 하기", 3, f"{core}, 이렇게 쓰고 있나요?", "쓰는 법만 바꿔도 훨씬 오래 씁니다.", "흔히 잘못 쓰는 모습을 먼저 보여 준다"),
            *((f"방법 {i}", 6, f"{i}. {h['title']}", _first(h["desc"]), f"{h['title']} 해야 할 일을 손 가까이에서 순서대로 찍는다") for i, h in enumerate(howto, 1)),
            *show[:1], *brand,
            ("저장 유도", 4, "저장해 두세요", "필요할 때 다시 볼 수 있게 저장해 두세요.", "세 가지 방법을 한 화면에 정리한다"), close]
        caption = f"{it} 오래 쓰는 법입니다.\n\n" + "\n\n".join(f"{i}. {h['title']}\n{h['desc']}" for i, h in enumerate(howto, 1)) + "\n\n나만의 방법이 있다면 댓글로 알려 주세요."
    elif key == "list":
        scenes = [
            ("멈추게 하기", 3, f"{core} 고를 때 {len(checks)}가지만", "세 번째까지 꼭 보고 고르세요.", "손가락으로 숫자를 펴 보인다"),
            *((f"{i}번", 6, f"{i}. {c['title']}", _first(c["desc"]), f"{josa(c['title'], '을를')} 확인하는 장면을 가까이 찍는다") for i, c in enumerate(checks, 1)),
            ("결과", 5, "이 제품에 대 보면", ", ".join(usps[:3]) + ". 하나씩 직접 확인해 보세요." if has else "상세페이지에 적힌 정보와 하나씩 맞춰 보세요.", "앞의 기준을 제품에 하나씩 대 본다"),
            *brand, close]
        caption = f"{core} 고를 때 볼 것, 저장해 두세요.\n\n" + "\n\n".join(f"{i}. {c['title']}\n{c['desc']}" for i, c in enumerate(checks, 1)) + "\n\n몇 번을 놓치고 있었나요?"
    elif key == "review":
        scenes = [
            ("멈추게 하기", 3, f"{points[0]['head']}, 진짜일까?" if has else f"{core}, 직접 확인해 봅니다", "말로만 하면 못 믿으시니까 바로 보여 드릴게요.", "제품과 확인할 도구를 책상에 놓고 바로 시작한다"),
            *show,
            ("솔직한 답", 5, worry["worry"], worry["answer"], "질문을 크게 띄우고, 답이 되는 장면을 보여 준다"),
            *brand, close]
        caption = f"{core}, 궁금한 점을 직접 확인했습니다.\n\n" + "\n".join(f"{i}. {p['head']}" for i, p in enumerate(points, 1)) + f"\n\nQ. {worry['worry']}\nA. {worry['answer']}\n\n더 확인했으면 하는 점을 댓글로 남겨 주세요."
    else:
        scenes = [
            ("멈추게 하기", 3, pains[0], f"{pains[0]}. 저만 그런 거 아니죠?", "설명 없이 불편한 순간부터 바로 보여 준다"),
            ("공감 쌓기", 4, pains[2] if len(pains) > 2 else pains[1], f"{pains[2] if len(pains) > 2 else pains[1]}.", "다른 시간, 다른 장소에서 같은 불편이 반복된다"),
            ("전환", 4, plan["message"], f"그래서 {it} 고르는 기준부터 바꿨습니다.", "화면이 밝아지며 제품이 처음 나온다"),
            *show[:2], *brand,
            ("솔직한 답", 5, worry["worry"], worry["answer"], "질문을 크게 띄우고, 답이 되는 장면을 보여 준다"), close]
        caption = f"{pains[0]}.\n\n이런 적 있다면 {it} 고르는 기준을 바꿔 보세요.\n\n" + "\n".join(f"✔ {p['head']}" for p in points) + "\n\n가장 불편했던 점은 무엇인가요?"
    return scenes, caption
