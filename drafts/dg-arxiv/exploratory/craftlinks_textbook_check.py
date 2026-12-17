# Re-run of the craftlinks audit's own textbook bubble sort and DG function, with its seeds (5000 + f*1000 + i), N=100, 60 trials.
import ast, random, statistics as st, sys
src=open(sys.argv[1]).read(); tree=ast.parse(src)
want={"traditional_bubble","monotonicity_error","dedup","get_discrepency_arr","dg_buggy_vs_fixed"}
ns={}; exec(compile(ast.Module([n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in want],[]),"craft","exec"),ns)
for f in range(4):
    v=[]
    for i in range(60):
        rng=random.Random(5000+f*1000+i); arr=list(range(100)); rng.shuffle(arr)
        fv=[arr[k] for k in rng.sample(range(100),f)]
        _,_,_,h=ns["traditional_bubble"](arr,frozen_vals=fv)
        v.append(ns["dg_buggy_vs_fixed"]([ns["monotonicity_error"](s) for s in h])[1])
    print(f, round(st.mean(v),4))
