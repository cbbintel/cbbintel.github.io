/* Reviewed factual picks; no scouting prose. Not an automatic feed.
 * Tuple: name, school, ESPN, Game Theory, B/R. null is unknown/not listed.
 * Game Theory's abbreviated Branch/Ngongba/Ekezie chapter names are excluded.
 * International prospects are outside this college roster view. */
window.CBB_DRAFT_PROJECTIONS={year:2027,checked:'2026-12-06',maxAgeDays:60,sources:[
{id:'espn',name:'ESPN',author:'Jeremy Woo',date:'2026-12-03',depth:60,status:'verified',url:'https://www.espn.com/nba/story/_/id/50596923/2027-nba-mock-draft-60-picks',note:'Current ESPN mock is by Jeremy Woo, not Jonathan Givony. Both rounds verified.'},
{id:'vecenie',name:'Game Theory',author:'Sam Vecenie with Adam Finkelstein',date:'2026-11-24',depth:30,status:'verified',url:'https://www.youtube.com/watch?v=YMAbB844FZM',note:'Mock 2.0: first round only. Published chapter selections verified; three abbreviated names excluded pending identity confirmation. No second-round coverage.'},
{id:'wasserman',name:'Bleacher Report',author:'Jonathan Wasserman',date:'2026-11-17',depth:60,status:'verified',url:'https://bleacherreport.com/articles/25534075-new-2027-nba-mock-draft-full-2-round-predictions-pro-comps',note:'Both rounds verified.'}
],players:`Tyran Stokes|Kansas|1|1|1
Quentin Coleman|Illinois|2|2|3
Caleb Holt|Arizona|3|5|2
Motiejus Krivas|Arizona|5|13|17
Bruce Branch III|BYU|6||4
Jordan Smith Jr.|Arkansas|7|6|5
Ivan Kharchenkov|Arizona|8|7|10
Colben Landrew|UConn|9|8|15
Thomas Haugh|Florida|10|11|13
Braylon Mullins|UConn|11|12|9
Alijah Arenas|USC|12|9|7
Amari Allen|Alabama|13|10|12
Caleb Gaskins|Miami FL|14|14|25
Patrick Ngongba II|Duke|15||8
Sayon Keita|North Carolina|16||
Brandon McCoy Jr.|Michigan|17||22
Obinna Ekezie Jr.|Louisville|18||14
Jordan Scott|Michigan State|19|26|28
Malachi Moreno|Kentucky|20||33
Adonis Ratliff|USC|21||
Billy Richmond III|Arkansas|22|18|32
Alex Condon|Florida|23||45
Luigi Suigo|Villanova|24||34
Tounde Yessoufou|St. John's|25|19|30
Jason Crowe Jr.|Missouri|26|25|26
Austin Goosby|Texas|27||
Shelton Henderson|Miami FL|29||
Andrej Stojakovic|Illinois|30|17|55
Dame Sarr|Duke|31||
Miles Sadler|West Virginia|32|21|21
Brady Koehler|Notre Dame|34|28|
Joseph Tugler|Houston|35||
Anthony Thompson|Ohio State|36||
Miikka Muurinen|Arkansas|37||19
Maximo Adams|North Carolina|38||
Tyler Tanner|Vanderbilt|39|30|
David Mirkovic|Illinois|40||27
JJ Andrews|Arkansas|41||20
Davis Fogle|Gonzaga|42|16|11
Christian Collins|USC|43||
Michael Ruzic|LSU|44||
Matas Vokietaitis|Texas|45|20|37
Na'jai Hines|UConn|46||18
Toni Bryant|Missouri|47|22|
Dylan Mingo|Baylor|48||
Pryce Sandfort|Nebraska|50||41
Amare Bynum|Ohio State|51||35
Jeremy Fears Jr.|Michigan State|52|29|47
Milan Momcilovic|Kentucky|53||43
Miles Byrd|Providence|54||57
Baye Ndongo|Pittsburgh|55||
Tomislav Ivisic|Illinois|56||
Mason Falslev|Utah State|57||46
Zvonimir Ivisic|Illinois|58||
Braden Huff|Gonzaga|59||
PJ Haggerty|Texas A&M|60||
Abdou Toure|Arkansas|||16
Stefan Vaaks|Illinois|||29
Sam Lewis|Virginia|||36
Kayden Mingo|Baylor|||38
Trey McKenney|Michigan||24|39
Paulius Murauskas|Arizona State|||40
Alvaro Folgueiras|Louisville|||42
Rueben Chinyelu|Florida|||44
Kellen Thames|Saint Louis|||49
Silas Demary Jr.|UConn|||50
Collin Chandler|BYU|||51
Amani Hansberry|Virginia Tech|||52
Nolan Winter|Wisconsin|||53
John Blackwell|Duke|||56
Finley Bizjack|West Virginia|||58
Somto Cyril|Miami FL|||59
Money Williams|Boston College|||60`.split('\n').map(row=>row.split('|').map((v,i)=>i<2?v:v?Number(v):null))};
