/* 旧测试入口。V2 直接加载与浏览器相同的算法，无需截取或写入全局临时目录。 */
globalThis.window = globalThis;
require('../minitool/assets/data.js');
require('../minitool/assets/recommend.js');
module.exports = globalThis.JonesFit;
