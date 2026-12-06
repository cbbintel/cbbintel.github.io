"""Conservative one-to-one ESPN / KenPom identity matching."""
import re, unicodedata, difflib

def norm(s):
 s=unicodedata.normalize('NFKD',str(s or '')).casefold().replace('&','and')
 s=re.sub(r'\bst\.?\b','state',s)
 return re.sub('[^a-z0-9]','',s)

# Explicit school-name equivalences, not substring or mascot matches.
GROUPS=[
 ('Grambling','Grambling State'),('SIUE','SIU Edwardsville','Southern Illinois Edwardsville'),
 ('UConn','Connecticut'),('Ole Miss','Mississippi'),('Pitt','Pittsburgh'),('UMass','Massachusetts'),
 ('Miami FL','Miami (FL)','Miami Florida'),('Miami OH','Miami (OH)','Miami Ohio'),
 ('BYU','Brigham Young'),('LSU','Louisiana State'),('SMU','Southern Methodist'),('TCU','Texas Christian'),
 ('UCF','Central Florida'),('UNLV','Nevada Las Vegas'),('UAB','Alabama Birmingham','Alabama at Birmingham'),
 ('USC','Southern California'),('McNeese','McNeese State'),('Nicholls','Nicholls State'),
 ('SEMO','Southeast Missouri','SE Missouri','Southeast Missouri State','SE Missouri State','SE Missouri St'),
 ('SFA','Stephen F Austin','Stephen F. Austin'),('East Texas A&M','Texas A&M Commerce','Texas A&M-Commerce'),
 ('Little Rock','Arkansas Little Rock','Arkansas-Little Rock','UALR'),
 ('UT Arlington','Texas Arlington','Texas-Arlington','UTA'),('UT Rio Grande Valley','UTRGV','Texas Rio Grande Valley'),
 ('UT Martin','Tennessee Martin','Tennessee-Martin'),('UTEP','Texas El Paso'),('UTSA','Texas San Antonio'),
 ('FIU','Florida International'),('FAU','Florida Atlantic'),('FGCU','Florida Gulf Coast'),
 ('UIC','Illinois Chicago','Illinois-Chicago'),('IU Indianapolis','IUPUI','IU Indy','Indiana University Indianapolis'),
 ('Purdue Fort Wayne','Fort Wayne','IPFW'),('Milwaukee','Wisconsin Milwaukee','UW Milwaukee'),
 ('Green Bay','Wisconsin Green Bay','UW Green Bay'),('Kansas City','UMKC','Missouri Kansas City'),
 ('Omaha','Nebraska Omaha'),('Loyola Chicago','Loyola (Chicago)','Loyola IL'),
 ('Loyola Maryland','Loyola (MD)','Loyola MD'),('LIU','Long Island','Long Island University'),
 ('UMBC','Maryland Baltimore County'),('UMass Lowell','Massachusetts Lowell'),
 ('UNC Asheville','North Carolina Asheville'),('UNC Greensboro','North Carolina Greensboro'),
 ('UNC Wilmington','North Carolina Wilmington'),('NC A&T','North Carolina A&T','N.C. A&T'),
 ('NC Central','North Carolina Central','N.C. Central'),('NC State','North Carolina State','N.C. State'),
 ('Charleston','College of Charleston'),('Charleston Southern','Charleston So'),
 ('Queens','Queens NC','Queens (NC)','Queens University of Charlotte'),
 ('St Thomas','Saint Thomas','St. Thomas MN','St Thomas (MN)'),
 ('St Johns','Saint Johns'),('St Josephs','Saint Josephs'),('St Bonaventure','Saint Bonaventure'),
 ('St Francis PA','Saint Francis PA','Saint Francis (PA)','St Francis (PA)'),
 ('Saint Marys','St Marys','Saint Marys CA','St Marys CA'),('Saint Peters','St Peters'),
 ('Mount St Marys','Mount Saint Marys'),('Seattle','Seattle U'),
 ('California Baptist','Cal Baptist','CBU'),('Cal State Bakersfield','CSU Bakersfield','Cal St Bakersfield'),
 ('Cal State Fullerton','CSU Fullerton','Cal St Fullerton'),('Cal State Northridge','CSU Northridge','Cal St Northridge','CSUN'),
 ('Long Beach State','Long Beach St','Cal State Long Beach'),('UC Santa Barbara','UCSB'),
 ('UC San Diego','UCSD'),('UC Davis','UCD'),('UC Irvine','UCI'),('UC Riverside','UCR'),
 ('Southern Miss','Southern Mississippi'),('Southern','Southern University'),
 ('Alcorn','Alcorn State'),('Mississippi Valley State','Mississippi Valley St','MVSU'),
 ('Arkansas Pine Bluff','Arkansas-Pine Bluff','UAPB'),('Texas Southern','Texas So'),
 ('Bethune Cookman','Bethune-Cookman'),('Prairie View','Prairie View A&M'),
 ('South Carolina Upstate','USC Upstate','SC Upstate'),('South Carolina State','SC State','S Carolina St'),
 ('South Carolina','S Carolina'),('North Dakota State','N Dakota St','NDSU'),('South Dakota State','S Dakota St','SDSU Jackrabbits'),
 ('East Tennessee State','ETSU','E Tennessee St'),('Middle Tennessee','Middle Tennessee State','MTSU'),
 ('Western Kentucky','W Kentucky','WKU'),('Eastern Kentucky','E Kentucky','EKU'),
 ('Northern Kentucky','N Kentucky','NKU'),('Western Michigan','W Michigan'),('Eastern Michigan','E Michigan'),
 ('Central Michigan','C Michigan'),('Western Illinois','W Illinois'),('Eastern Illinois','E Illinois'),
 ('Northern Illinois','N Illinois'),('Northern Iowa','N Iowa','UNI'),('Northern Arizona','N Arizona'),
 ('Eastern Washington','E Washington'),('Southeastern Louisiana','SE Louisiana'),('Louisiana','Louisiana Lafayette','Louisiana-Lafayette'),
 ('Louisiana Monroe','UL Monroe','ULM'),('Louisiana Tech','Louisiana Tech University','LA Tech'),
 ('Lindenwood','Lindenwood University'),('Le Moyne','LeMoyne'),('Houston Christian','Houston Baptist','HCU'),
 ('Abilene Christian','ACU'),('Incarnate Word','UIW'),('Tarleton State','Tarleton'),
 ('Utah Tech','Dixie State'),('Utah Valley','UVU'),('Central Arkansas','C Arkansas'),
 ('Central Connecticut','Central Connecticut State','CCSU'),('Fairleigh Dickinson','FDU'),
 ('Saint Louis','St Louis','SLU'),('Detroit Mercy','Detroit'),('Robert Morris','RMU'),
 ('Virginia Commonwealth','VCU'),('Virginia Military Institute','VMI'),('The Citadel','Citadel'),
 ('William & Mary','William and Mary'),('George Washington','GW'),('George Mason','GMU'),
 ('North Florida','N Florida','UNF'),('South Florida','S Florida','USF'),
 ('Appalachian State','App State'),('Coastal Carolina','Coastal'),('Georgia Southern','Ga Southern'),
 ('Georgia State','Ga State'),('Kennesaw State','Kennesaw St'),('Jacksonville State','Jacksonville St','Jax State'),
 ('New Mexico State','N Mexico St','NMSU'),('New Mexico','N Mexico'),('Sam Houston','Sam Houston State'),
 ('Texas State','Texas St'),('Troy','Troy University'),('San Jose State','San José State'),
 ('Northern Colorado','N Colorado'),('Northwestern State','Northwestern St'),
 ('Stetson','Stetson University'),('Stonehill','Stonehill College'),('Mercyhurst','Mercyhurst University'),
 ('West Georgia','University of West Georgia'),('New Haven','University of New Haven'),
 ('Chicago State','Chicago St'),('Coppin State','Coppin St'),('Maryland Eastern Shore','UMES','Md Eastern Shore'),
 ('Delaware State','Delaware St'),('Morgan State','Morgan St'),('Norfolk State','Norfolk St'),
 ('Texas A&M Corpus Christi','Texas A&M-Corpus Christi','Texas A&M CC','TAMUCC','Texas A&M Corpus Chris'),
 ('Albany','UAlbany','SUNY Albany'),
 ('Sacramento State','Sacramento St'),('Portland State','Portland St'),('Montana State','Montana St'),
 ('San Francisco','San Francisco Dons'),('Boston University','Boston U','BU'),('American','American University'),
 ('Penn','Pennsylvania'),('Penn State','Pennsylvania State'),
 ('Missouri State','Missouri St'),('Murray State','Murray St'),('Ball State','Ball St'),
 ('Wright State','Wright St'),('Youngstown State','Youngstown St'),('Cleveland State','Cleveland St'),
 ('Oakland','Oakland University'),
]
# "St." at the start of a name means Saint, not State. Explicit groups use
# normalized variants so both spellings converge without changing other schools.
ALIASES={}
for group in GROUPS:
 key=norm(group[0])
 for name in group: ALIASES[norm(name)]=key

def key(s):
 k=norm(s);return ALIASES.get(k,k)

VERIFIED_IDS={'2546':'Southeast Missouri','357':'Texas A&M Corpus Chris','399':'Albany','193':'Miami OH','2390':'Miami FL'}

def names(t):
 fields=[t.get('location'),t.get('shortDisplayName'),t.get('displayName'),t.get('nickname')]
 # ESPN name is usually a mascot; never match it alone. Strip an exact mascot
 # suffix from full displayName only when the provider explicitly supplies it.
 full=t.get('displayName','');mascot=t.get('name','')
 if mascot and full.endswith(' '+mascot):fields.append(full[:-len(mascot)-1])
 # Miami is the exceptional bare ambiguous name: use ESPN abbreviation or ID.
 ident=str(t.get('id','')); ab=str(t.get('abbreviation','')).upper()
 if ident in VERIFIED_IDS:return [VERIFIED_IDS[ident]]
 if ab in ('M-OH','MIAOH','MIOH'):return ['Miami OH']
 if ab=='MIAFL':return ['Miami FL']
 return [x for x in fields if x and norm(x)!='miami']

def match_roster(raw,kp,overrides=None):
 overrides={**(overrides or {}),**VERIFIED_IDS}; index={}; byname={}
 for row in kp:
  index.setdefault(key(row[0]),[]).append(tuple(row));byname.setdefault(norm(row[0]),[]).append(tuple(row))
 proposals={};issues=[];used={}
 for t in raw:
  ident=str(t['id']); ns=names(t)
  if ident in overrides: matches=set(byname.get(norm(overrides[ident]),[]))
  else: matches={r for n in ns for r in index.get(key(n),[])}
  if len(matches)==1:
   r=next(iter(matches));proposals[ident]=r;used.setdefault(r[0],[]).append(ident)
  else:
   suggestions=difflib.get_close_matches(key(ns[0]) if ns else '',list(index),n=5,cutoff=.45)
   issues.append({'espn_id':ident,'team':t.get('location') or t.get('displayName'),'espn_names':ns,'reason':'ambiguous' if matches else 'unmatched','candidates':[r[0] for r in matches] or [r[0] for k in suggestions for r in index[k]]})
 for n,ids in used.items():
  if len(ids)>1:
   for ident in ids:
    proposals.pop(ident,None);issues.append({'espn_id':ident,'team':n,'reason':'duplicate KenPom assignment','candidates':[n]})
 missing=[r[0] for r in kp if r[0] not in {x[0] for x in proposals.values()}]
 return proposals,issues,missing
