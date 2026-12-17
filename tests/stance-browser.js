// 同一设定的板面、板底应仅改变观察方向及遮挡，不能更换左右脚和出界量。
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

async function run() {
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge'});
  try {
    const page = await browser.newPage({viewport:{width:390, height:844}, offline:true, hasTouch:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', req => errors.push(req.url()));
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390]) {
      await page.setViewportSize({width, height:width === 320 ? 568 : 844});
      const count = await page.evaluate(() => {
        const $ = s => document.querySelector(s);
        let tested = 0;
        for (const [index, model] of window.JONES_DATA.entries()) {
          const check = (ok, msg) => { if (!ok) throw Error(model.name + ' ' + msg); };
          const regular = index % 2 === 0;
          const setup = {fa:21, ba:-9, span:56, offset:index%3===0 ? -8 : 7, length:305};
          const input = {H:177, W:78, EU:42.5, pref:'none', level:'mid', style:'all',
            stanceDir:regular ? 'regular' : 'goofy', setup};
          const size = model.sizes[Math.floor(model.sizes.length/2)];
          if (model.audience === '儿童') { setup.span=size.stance; setup.length=260; }
          const result = JonesFit.sizeFor(model,input,size.size);
          const frontFirst = regular ? result.stanceInfo.front : result.stanceInfo.back;
          const backLast = regular ? result.stanceInfo.back : result.stanceInfo.front;
          const stock = {'Kids Happy Mountain Package':'Kids Happy Mountain', 'Kids Prodigy Package':'Youth Prodigy'};
          const pair = JonesUI.faces(JONES_DATA.find(m => m.name === stock[model.name]) || model);
          $('#modelSelect').value = model.name;
          const preview = document.createElement('div');
          preview.innerHTML = JonesStance.profile(input);
          check(preview.querySelector('image').getAttribute('href') === pair[0], '档案未展示板面');
          check(preview.querySelectorAll('.sangle-ring').length === 2, '档案角度刻度缺失');
          check(preview.querySelectorAll('.sbindings').length === 2, '档案固定器缺失');
          check(preview.textContent.includes('+'+setup.fa+'°') && preview.textContent.includes('−9°'), '站姿角度错误');
          JonesStance.open(result,false,()=>{});
          const board = $('.sboard');
          for (const mode of [0,1]) {
            if (mode) $('[data-action=sole]').click();
            check(board.dataset.nose === (regular ? 'left' : 'right'), '翻面后板头方向错误');
            check(board.querySelector('image').getAttribute('href') === pair[mode], '总图板面和板底混淆');
            check(board.querySelectorAll('.sbindings').length === (mode ? 0 : 2), '板底不应显示固定器');
            const details = [...document.querySelectorAll('.sdetail')];
            check(details.length === 2, '局部图缺失');
            for (const [i,detail] of details.entries()) {
              const foot = i === 0 ? frontFirst : backLast;
              const svg = detail.querySelector('svg');
              check(detail.querySelector('image').getAttribute('href') === pair[mode], '局部图面错误');
              const upperLabel = [...svg.querySelectorAll('text')].find(t => +t.getAttribute('y') < 50);
              check(upperLabel.textContent === (mode ? '鞋跟' : '鞋尖'), '鞋尖/鞋跟未随视角翻转');
              check(!!detail.querySelector('.supper') === !mode, '视角混淆');
              if (!mode) continue;
              const first = foot.heel > 0, last = foot.toe > 0;
              const exposed = svg.querySelector('.sreveal');
              check(!!exposed === (first || last), '全包覆时不应显示鞋底');
              if (!exposed) continue;
              const use = svg.querySelector('use');
              check(use && use.getAttribute('href') === '#sole' && use.parentNode === exposed, '鞋底未裁切');
              check(use.getAttribute('transform').includes('scale(1 -1)'), '未从板底向上观察');
              const plate = svg.querySelector('clipPath rect');
              const windows = [...svg.querySelectorAll('clipPath[id^=sFootGap] rect')];
              const top = +plate.getAttribute('y'), bottom = top + +plate.getAttribute('height');
              check(windows.length === Number(first) + Number(last), '出界区域数不符');
              for (const cut of windows) {
                const y=+cut.getAttribute('y'), h=+cut.getAttribute('height');
                check(y+h <= top + .001 || y >= bottom - .001, '板内泄漏鞋底图案');
              }
            }
            check($('#stanceView').scrollWidth <= innerWidth+1, '横向溢出');
          }
          $('[data-action=edit]').click();
          check($('.sboard image').getAttribute('href')===pair[0], '进阶测量应展示板面');
          $('[data-action=back]').click();
          check($('.sboard image').getAttribute('href')===pair[1], '退出测量应恢复板底');
          $('[data-action=back]').click();
          tested++;
        }
        const model = JONES_DATA.find(item=>item.name==='Men’s Howler');
        const input = {H:177, W:78, EU:42, pref:'none', style:null, level:'mid',
          stanceDir:'regular', setup:{fa:36,ba:27,span:56,offset:0,length:230}};
        JonesStance.open(JonesFit.sizeFor(model,input,'158'), false, ()=>{});
        $('[data-action=sole]').click();
        if ($('.sboard use,.sfeet use,.sreveal')) throw Error('鞋底完全收在板内时不应有可见鞋底');
        $('[data-action=spec]').click();
        if (/手册|P\.\d+/.test($('#stanceHelp').textContent)) throw Error('规格中仍含页码');
        $('[data-action=back]').click();
        $('[data-action=back]').click();
        return tested;
      });
      assert.equal(count,48);
      assert.deepEqual(errors,[]);
      console.log('PASS', width, 'px', count, '款板面、固定器、鞋底遮挡、前后脚和站姿编辑切换');
    }
  } finally {
    await browser.close();
  }
}
run().catch(e => {console.error(e); process.exitCode=1;});
