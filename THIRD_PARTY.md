# 第三方组件与授权

[百浪许可](LICENSE)仅适用于按该协议发布的原创部分。下列组件的原始许可和版权声明继续有效。重新分发时，需一并保留适用的声明。

| 组件 | 版本或来源 | 许可与用途 |
|---|---|---|
| [drama-skills](https://github.com/zenstory-ai/drama-skills) | [随库的文本与许可](导演片场/drama-skills.json) | MIT，编剧参考材料。原始版权及许可全文在 `license` 字段 |
| [Three.js](https://github.com/mrdoob/three.js) | 0.185.1 | MIT，三维显示、glTF 读写与示例模型构建 |
| [SAT.js](https://github.com/jriecken/sat-js) | 0.9.0 | MIT，平面碰撞检查 |
| [Mediabunny](https://github.com/Vanilagy/mediabunny) | [1.66.7 源码包](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.7.tgz) | MPL-2.0，预演编码。原始源文件随 npm 包的 `src/` 提供 |
| [esbuild](https://github.com/evanw/esbuild) | 0.27.2 | MIT，构建工具 |
| [Playwright Core](https://github.com/microsoft/playwright) | 1.57.0 | Apache-2.0，用本机浏览器构建预览和运行检查 |

锁定版本与间接依赖见 [package-lock.json](导演片场/package-lock.json)。运行 `npm ci` 后可在各依赖目录查阅原始许可。构建脚本将百浪许可、本文、编剧材料、Three.js、SAT.js 及 Mediabunny 的许可写入生成的 HTML。若修改或分发 MPL 覆盖的文件，请按 [MPL 2.0](https://www.mozilla.org/MPL/2.0/) 提供其对应源码。

示例家具和道具由仓库中的参数化几何生成。场景封面由本项目的三维场景渲染。导入其他模型、贴图、字体或剧本时，请另行核实来源与可分发范围。
