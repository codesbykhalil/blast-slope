import fs from "node:fs";
import path from "node:path";

const TARGET_FILES = [
  "src/views/DesignEditor/components/Panels/panelItems/AutoHole.tsx",
  "src/views/DesignEditor/components/Panels/panelItems/Network.tsx",
  "src/views/DesignEditor/components/Canvas/Canvas3D.tsx",
];

function stripDebugCode(content) {
  // 仅删除“整行”的 console.log，避免误删复杂表达式导致语法损坏
  let next = content.replace(/^[ \t]*console\.log\(.*\)[ \t]*;?[ \t]*\r?\n/gm, "");
  // 删除 debugger
  next = next.replace(/^[ \t]*debugger\s*;?[ \t]*\r?\n/gm, "");
  // 清理多余空行（最多保留两个连续空行）
  next = next.replace(/\n{3,}/g, "\n\n");
  return next;
}

function main() {
  const root = process.cwd();
  let changedCount = 0;

  for (const relativePath of TARGET_FILES) {
    const fullPath = path.join(root, relativePath);
    if (!fs.existsSync(fullPath)) {
      continue;
    }
    const original = fs.readFileSync(fullPath, "utf8");
    const cleaned = stripDebugCode(original);
    if (cleaned !== original) {
      fs.writeFileSync(fullPath, cleaned, "utf8");
      changedCount += 1;
      console.info(`[strip-debug] cleaned: ${relativePath}`);
    } else {
      console.info(`[strip-debug] unchanged: ${relativePath}`);
    }
  }

  console.info(`[strip-debug] done, changed files: ${changedCount}`);
}

main();
