"""Preserve prior matrix and add gap register; no automatic acceptance signoff."""
import csv,json
from coverage_v20 import report as prior_report
from pathlib import Path

def report(source,out,baseline,current):
 result=prior_report(source,out,baseline,current)
 # New references are related, not full acceptance proof. Scope physical and human gates separately.
 related={'P02':['B21-dashboard','B24-CASH-cashier'],'P04':['B35-customer-controls'],'P06':['A23-02'],'P07':['A25-02','A29-01'],'P08':['A27-01','A27-02'],'P10':['A29-01'],'P20':['A37-01'],'P21':['A37-01'],'P22':['A37-01'],'P27':['A27-01'],'P35':['B24-owner-nav-search'],'P36':['A23-01'],'P37':['B35-landing-repeat'],'P38':['B35-owner-landmarks'],'P39':['A33-01','A33-02','A33-03'],'P42':['A33-01'],'P50':['A37-01'],'P55':['B21-health'],'P59':['B21-health'],'P63':['B22-invoices']}
 path=out/'pilot_acceptance_66.csv';rows=list(csv.DictReader(path.open(encoding='utf-8-sig',newline='')))
 for r in rows:
  refs=related.get(r['id'],[]);r['v40_related_refs']='; '.join(refs);r['v40_status']='; '.join(current.get(k,'NOT_RUN') for k in refs)
 with path.open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
 gap=[('all UI actions','PARTIAL','Read-only route and control audit; not every click, modal or form state executed'),('all role combinations','PARTIAL','Selected HTTP and UI matrix, not full Cartesian role x permission x route'),('visual regression','PARTIAL','Same-run repeatability only; no approved golden screenshots'),('accessibility','PARTIAL','Landmark and keyboard checks only; no WCAG compliance claim'),('load/endurance','PARTIAL','Bounded 80+60 read requests and replay; no long duration or production capacity SLA'),('penetration testing','PARTIAL','Local authorization and security header checks only; not an independent penetration test'),('crash/offline','PARTIAL','Controlled restart plus existing crash and offline regression rechecks; not physical WAN/LAN failure'),('installation/upgrade','PARTIAL','Existing-data schema migration recheck; no clean physical Windows installer/upgrade acceptance'),('native Android/iOS','NOT_RUN','Native build and physical device acceptance'),('printer/LAN','NOT_RUN','Physical printer, separate devices, network interruption'),('independent UAT','NOT_RUN','66 user-driven scenarios'),('formal acceptance','NOT_RUN','186 formal cases require exact evidence and acceptance decision')]
 with (out/'coverage_gap_register.csv').open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(['area','coverage','remaining']);w.writerows(gap)
 result.update(v40_pilot_additional_reference_rows=sum(bool(r['v40_related_refs']) for r in rows),v40_pilot_rows_with_related_new_pass=sum('PASS' in r['v40_status'].split('; ') for r in rows),v40_gap_rows=len(gap))
 return result
