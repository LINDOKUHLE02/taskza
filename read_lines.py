import sys

with open("src/app/book/[categoryId]/page.tsx", "r", encoding="utf-8") as f:
    lines = f.readlines()

start = int(sys.argv[1]) if len(sys.argv) > 1 else 0
end = int(sys.argv[2]) if len(sys.argv) > 2 else len(lines)

for i in range(start, min(end, len(lines))):
    print(f"{i+1:4d}: {lines[i]}", end="")
