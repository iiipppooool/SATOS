import sqlite3
c=sqlite3.connect('prisma/dev.db')
need={'information-and-ideas':14,'craft-and-structure':15,'expression-of-ideas':11,'standard-english-conventions':14,'algebra':15,'advanced-math':15,'problem-solving-and-data-analysis':7,'geometry-and-trigonometry':7}
caps={d:(n,n//need[d]) for d,n in c.execute('select s.domainId,count(*) from Question q join Skill s on s.id=q.skillId where q.active=1 group by 1')}
print({k:v for k,v in caps.items() if k in ('information-and-ideas','craft-and-structure','expression-of-ideas','standard-english-conventions')}, 'TESTS', min(v[1] for v in caps.values()))
