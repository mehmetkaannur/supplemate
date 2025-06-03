import requests
from bs4 import BeautifulSoup
from enum import Enum

class InteractionAttributes(Enum):
    FST_DRUG = "fst_drug"
    SND_DRUG = "snd_drug"
    SEVERITY = "severity"
    DESCRIPTION = "description"

class Severity(Enum):
    SEVERE = "severe"
    MODERATE = "moderate"
    MILD = "mild"
    UNKNOWN = "unknown"


# assume drug, checkingDrugs are all lowercase
# checkingDrugs = None finds all interactions
def getInteractions(drug: str, checkingDrugs: set[str] = None, baseUrl = "https://bnf.nice.org.uk/interactions/") -> list[dict]:
    # need to replace spaces between each word of drug with - in url
    res = requests.get(f"{baseUrl}/{drug.replace(" ", "-")}")
    soup = BeautifulSoup(res.text, 'html.parser')

    interactions = []
    ol_element = soup.find("ol", class_="{BnfInteractant-slug}-module--interactionsList--af253")


    for li in ol_element.find_all("li"):
        inter = {}
        h3 = li.find("h3")
        if h3:
            a_tag = h3.find("a")

            # getting other drug name
            if (a_tag):
                other_drug = a_tag.get_text(strip=True).lower()
            else:
                # some drugs in the interaction list don't have a href link
                other_drug = h3.get_text(strip=True).lower()


            if (checkingDrugs is not None) and (other_drug not in checkingDrugs):
                continue

            [fst_drug, snd_drug] = sorted([drug, other_drug])
            inter[InteractionAttributes.FST_DRUG.value] = fst_drug
            inter[InteractionAttributes.SND_DRUG.value] = snd_drug

            p = li.find("ul").find("p")
            if (not p):
                continue
            inter[InteractionAttributes.DESCRIPTION.value] = p.get_text(strip=True)
            dd = li.find("ul").find("li").find("dd")
            if (not dd):
                continue

            inter[InteractionAttributes.SEVERITY.value] = dd.get_text(strip=True)
            interactions.append(inter)
    return interactions

# print(getInteractions(drug="ibuprofen", checkingDrugs={"warfarin"}, baseUrl="https://bnf.nice.org.uk/interactions/"))
print(getInteractions(drug="Inotuzumab ozogamicin", checkingDrugs=None, baseUrl="https://bnf.nice.org.uk/interactions/"))
