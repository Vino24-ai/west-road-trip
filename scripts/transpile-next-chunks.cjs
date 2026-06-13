const fs = require("fs");
const path = require("path");
const esbuild = require("esbuild");

const staticDir = path.join(process.cwd(), "out", "_next", "static");

if (!fs.existsSync(staticDir)) {
  console.error("没有找到 out/_next/static，请先确认 next build 是否成功。");
  process.exit(1);
}

function walk(dir) {
  const items = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const item of items) {
    const fullPath = path.join(dir, item.name);

    if (item.isDirectory()) {
      files.push(...walk(fullPath));
    } else if (item.isFile() && item.name.endsWith(".js")) {
      files.push(fullPath);
    }
  }

  return files;
}

const jsFiles = walk(staticDir);

console.log(`准备转译 ${jsFiles.length} 个 Next 静态 JS 文件。`);

for (const file of jsFiles) {
  const source = fs.readFileSync(file, "utf8");

  try {
    const result = esbuild.transformSync(source, {
      loader: "js",
      target: ["ios12", "safari12"],
      format: "iife",
      supported: {
        "dynamic-import": true,
      },
      legalComments: "none",
    });

    fs.writeFileSync(file, result.code, "utf8");
    console.log("已转译：", path.relative(process.cwd(), file));
  } catch (err) {
    console.error("转译失败：", path.relative(process.cwd(), file));
    console.error(err.message || err);
    process.exit(1);
  }
}

console.log("Next 静态 JS 已转译为 Safari 兼容版本。");
