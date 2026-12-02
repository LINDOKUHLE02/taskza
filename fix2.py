p = "src/app/tasker/activate/page.tsx"
s = open(p).read().splitlines()
del s[180]
open(p, "w").write("\n".join(s) + "\n")
print("ok")
