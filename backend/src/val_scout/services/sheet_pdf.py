from importlib.resources import files
from typing import TYPE_CHECKING

from fpdf import FPDF
from fpdf.enums import XPos, YPos

if TYPE_CHECKING:
    from val_scout.services.sheet_brief import Brief

# Riot's notice, the same words as the API description
FOOTER = (
    "val-scout is not endorsed by Riot Games; VALORANT is a trademark of Riot Games, Inc. "
    "Data: GRID."
)
FONT = "DejaVu"  # bundled TTF: core fonts are Latin-1 only, names are not


class _Pdf(FPDF):
    def footer(self) -> None:
        self.set_y(-14)
        self.set_font(FONT, size=7)
        self.multi_cell(0, 3.5, f"{FOOTER}  Page {self.page_no()}/{{nb}}", align="C")


def render(brief: Brief) -> bytes:
    assets = files("val_scout") / "assets"
    pdf = _Pdf(format="A4")
    pdf.set_margins(12, 12, 12)
    pdf.set_auto_page_break(auto=True, margin=18)
    for style, name in (("", "DejaVuSans.ttf"), ("B", "DejaVuSans-Bold.ttf")):
        pdf.add_font(FONT, style, str(assets / name))
    pdf.set_title(brief.title)
    pdf.alias_nb_pages()
    pdf.add_page()
    pdf.set_font(FONT, "B", 15)
    pdf.multi_cell(0, 7, brief.title, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_font(FONT, size=8)
    pdf.multi_cell(0, 4, brief.subtitle, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(2)
    pdf.set_font(FONT, "B", 10)
    pdf.cell(0, 6, "Key points", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_font(FONT, size=8.5)
    for line in brief.takeaways:
        pdf.multi_cell(0, 4.5, f"- {line}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    for table in brief.tables:
        pdf.ln(2)
        pdf.set_font(FONT, "B", 10)
        pdf.cell(0, 6, table.heading, new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_font(FONT, size=7.5)
        with pdf.table(text_align="LEFT", line_height=4, padding=0.6) as t:
            for cells in (table.header, *table.rows):
                row = t.row()
                for cell in cells:
                    row.cell(cell)
    return bytes(pdf.output())
