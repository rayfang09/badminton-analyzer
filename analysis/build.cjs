const fs = require("node:fs");
const s = fs
  .readFileSync("viewer.html", "utf8")
  .replace("__DATA__", () => fs.readFileSync("rallies.json", "utf8"))
  .replace("__LOCAL__", () => JSON.stringify(""));
fs.writeFileSync((process.env.DEST || "../outputs/") + "Match-review.html", s);
