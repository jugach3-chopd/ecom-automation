"""Rules and filters that keep unconfirmed claims out of everything AI writes."""

import re

RULES = """## 반드시 지킬 것
- 자연스러운 한국어 구어체. 번역투와 상투적 문구("인생이 바뀜", "대박") 금지.
- 제공되지 않은 사실을 지어내지 말 것: 재질, 내부 구조, 부속품, 수치 스펙, 특허, 인증, 시험 결과, 수상, "최초"·"1위", 전문가 추천, 항균·친환경 효과, 병이나 증상이 낫는다는 말(예방, 완화, 개선), 무료배송, 보증, 판매량, 인기, 만족도, 고객 후기, 할인율, 가격.
- 문장마다 소리 내어 읽었을 때 한국 사람이 실제로 하는 말이어야 함. 억지 비유, 뜻이 통하지 않는 문장, 주어가 빠진 문장 금지.
- 한국어로만 쓸 것. 외국어 단어를 섞지 말 것.
- 타사 브랜드와 비교하지 말 것.
- 직접 써봤다는 가짜 체험담 금지.
- 설명 없이 JSON 객체만 출력."""


# Facts only the seller can confirm. A match is kept when the seller's own input contains it.
CLAIM = re.compile("|".join([
    r"\d[\d,.]*\s*(?:%|퍼센트|시간|만 ?명|원)",
    r"실사용 ?(?:후기|리뷰)|내돈내산|(?:직접|제가) ?(?:써|사용해) ?(?:봤|본 ?결과|보니)",
    r"만족도|만족해|만족하신|만족한다|많은 분",
    # "인증 여부를 확인하세요" is buying advice, and "인증샷" is a photo.
    r"특허(?!\s*(?:여부|유무))",
    r"(?<!본인)(?<!본인 )인증(?!샷|\s*(?:여부|유무))",
    r"식약처|식품의약품안전처|국가 ?공인|공인 ?기관|해썹|(?<![A-Za-z])(?:FDA|KC|CE|ISO|HACCP)(?![A-Za-z])",
    r"임상|시험 ?성적서|(?:시험|테스트|검사) ?(?:통과|완료)|검증(?:된|받은|을 받은|을 마친|을 거친|이 끝난)",
    r"수상작|수상 ?(?:경력|이력|내역)|(?:대상|금상|은상|동상|상을?) ?수상|어워드",
    r"(?:업계|국내|세계|한국|아시아) ?(?:최초|유일|최대|최고)|(?<!\d)1위",
    r"(?:의사|약사|전문가|전문의|피부과|연구진|연예인)[^\s.!?]{0,3} ?(?:추천|강력 추천|인정|개발)",
    r"항균|살균|무독성|친환경|치료 ?효과",
    # Food and cosmetics may not be advertised like medicine.
    r"(?:불면|숙면|혈압|혈당|당뇨|통증|염증|면역|피로|우울|스트레스|관절|아토피|여드름|탈모|변비|두통|생리통|질병|질환)[^.!?]{0,10}(?:치료|예방|완화|개선|회복|해소|효과|효능|낫|사라|줄어|줄여|좋아)",
    r"무료 ?배송|(?:평생|품질|무상) ?보증|무상 ?(?:AS|A/S|수리|교환)|당일 ?(?:출고|발송|배송)",
    # Specs and materials: "방수 여부를 확인하세요" is buying advice.
    r"(?:방수|방진|방염|내열|항온|저소음|무소음|저자극|초경량|내구성)(?!\s*(?:여부|유무|등급을 확인))",
    r"스테인리스|스텐|알루미늄|티타늄|원목|천연 ?가죽|순면|실리콘|국내산|유기농|무첨가|무방부제",
    # What the product can do is the seller's to say, however ordinary it sounds.
    r"(?:보온|보냉)(?!\s*(?:여부|유무|력을 확인))|(?:차갑게|차가운|시원하게|시원한|따뜻하게|따뜻한)[^.!?]{0,12}(?:유지|지속)|(?:오래|장시간|하루 ?종일)[^.!?]{0,10}(?:차갑|차가|시원|따뜻)",
    r"식기 ?세척기(?:에|로|도)?[^.!?]{0,8}(?:가능|사용할 수|돌려도|넣어도)|분리형|분해(?:가|해서|하여|되는|할 수|형| ?가능)",
    r"세균[^.!?]{0,10}(?:없|제거|차단|막)|(?:냄새|얼룩)[^.!?]{0,8}(?:완벽|말끔|완전|100)",
    r"베스트 ?셀러|최저가|한정 ?(?:수량|판매)|재구매율",
]), re.IGNORECASE)
FOREIGN = re.compile(r"[A-Za-z-]*[\u00c0-\u024f][A-Za-z\u00c0-\u024f-]*|[A-Za-z][A-Za-z-]{3,}|[\u0400-\u04ff\u3040-\u30ff\u4e00-\u9fff]+")


def clean(text: str, allowed: str, fallback: str) -> str:
    """Cut out sentences with unconfirmed claims, and stray foreign words."""
    def bad(pattern: re.Pattern, value: str) -> list[str]:
        return [m for m in pattern.findall(value) if m.lower() not in allowed.lower()]

    if not bad(CLAIM, text) and not bad(FOREIGN, text):
        return text.strip()
    kept = " ".join(p for p in re.split(r"(?<=[.!?])\s+", text) if not bad(CLAIM, p))
    for word in bad(FOREIGN, kept):
        kept = kept.replace(word, "")
    kept = re.sub(r"[\s,]+(?=[.!?])", "", kept)
    return re.sub(r"\s{2,}", " ", kept).strip(" ,") or fallback
