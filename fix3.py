p = "src/app/tasker/activate/page.tsx"
s = open(p).read().splitlines()
start = 388
end = 407
s[start:end] = []
open(p, "w").write("\n".join(s) + "\n")
print("done")
