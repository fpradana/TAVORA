"""Fail-closed report validation for the frozen browser plan. A PASS is not UAT."""
from collections import Counter

def validate_browser_report(rows, expected):
    if not isinstance(rows,list) or not expected or len(set(expected))!=len(expected):
        return {'complete':False,'missing':list(expected),'duplicate':[],'unexpected':[],'invalid':True,'all_pass':False}
    if any(not isinstance(row,dict) or not isinstance(row.get('id'),str) or row.get('status') not in ('PASS','FAIL','BLOCKED') for row in rows):
        return {'complete':False,'missing':list(expected),'duplicate':[],'unexpected':[],'invalid':True,'all_pass':False}
    counts=Counter(row['id'] for row in rows)
    missing=sorted(set(expected)-counts.keys());duplicate=sorted(k for k,v in counts.items() if v!=1);unexpected=sorted(counts.keys()-set(expected))
    complete=not (missing or duplicate or unexpected)
    return {'complete':complete,'missing':missing,'duplicate':duplicate,'unexpected':unexpected,'invalid':False,'all_pass':complete and all(row['status']=='PASS' for row in rows)}
