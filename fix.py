import sys
p = "src/app/tasker/activate/page.tsx"
s = open(p).read().splitlines()
del s[366]
open(p, "w").write("\n".join(s) + "\n")
print("ok")
