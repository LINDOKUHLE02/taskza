import os
with open("src/app/book/[categoryId]/page.tsx", "r", encoding="utf-8") as f:
    content = f.read()
# Remove the duplicate confirmAddress declaration (lines 175-191, 1-indexed)
# Keep the moved one at line 140
lines = content.split("\n")
out_lines = [l for i, l in enumerate(lines) if not (175 <= i+1 <= 191)]
with open("src/app/book/[categoryId]/page.tsx", "w", encoding="utf-8") as f:
    f.write("\n".join(out_lines))
print("Removed duplicate confirmAddress, kept moved one at line 140", len(lines) - len(out_lines))