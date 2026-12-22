// Run from the repository root with CHROMIUM_PATH and playwright-core.
const { chromium } = require('playwright-core');
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
async function printResume() {
    const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
    try {
        const page = await browser.newPage();
        for (const suffix of process.argv.includes('--fr') ? ['-fr'] : ['', '-fr']) {
            await page.setContent(readFileSync('tools/resume'+suffix+'.html','utf8'));
            await page.addStyleTag({path:'tools/resume.css'});
            if(process.env.PRIVATE_PHONE) {
                if(!process.env.PRIVATE_OUTPUT) throw Error('Choose a private output directory');
                await page.locator('header p:nth-of-type(2)').evaluate((p,t)=>p.append(' · '+t),process.env.PRIVATE_PHONE);
            }
            const pdf = await page.pdf({preferCSSPageSize:true,printBackground:true,tagged:true});
            if ((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length !== 1)
                throw Error('Adjust the CV to fit one A4 page before publishing.');
            writeFileSync(path.join(process.env.PRIVATE_OUTPUT||'.','Walid-Chyboub'+suffix+'.pdf'),pdf);
        }
    } finally {
        await browser.close();
    }
}
printResume();
