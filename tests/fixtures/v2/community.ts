// Synthetic V2 snapshot. Only the original schema is available when inserted.
export const old = {
  id: crypto.randomUUID(),
  plain: crypto.randomUUID(),
  hidden: crypto.randomUUID(),
  photos: [crypto.randomUUID(), crypto.randomUUID()],
  comment: crypto.randomUUID(),
}
export const seed = [
  "INSERT INTO community_profile VALUES ('a','first','听雨'), ('b','second','晚霞')",
  `INSERT INTO posts VALUES ('${old.id}','a','','看花','[]','${JSON.stringify(old.photos)}','SZU-YH-05','',3,4,7,0),
 ('${old.plain}','a','','旧帖','[]','[]',NULL,'旧食堂',1,1,1,0),
 ('${old.hidden}','a','','隐藏','[]','[]',NULL,'',2,2,1,1)`,
  ...old.photos.map((id) => `INSERT INTO pictures VALUES ('${id}','a',123)`),
  `INSERT INTO comments VALUES ('${old.comment}','${old.id}','b','真好',8,0)`,
  `INSERT INTO reactions VALUES ('${old.id}','b','save'), ('${old.id}','b','like')`,
]
