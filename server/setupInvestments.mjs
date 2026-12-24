import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setup } from './investments.mjs'

const folder=process.env.INVEST_DATA || join(homedir(),'.qynesis-investments')
const path=join(folder,'demo-access.txt')
mkdirSync(folder,{recursive:true,mode:0o700})
if(!existsSync(path)){
  const credentials=setup()
  writeFileSync(path,credentials.map(a=>a.email+'  '+a.password).join('\n')+'\n',{flag:'wx',mode:0o600})
}
console.log('Private local demo sign-ins saved in '+path)
