'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const project = path.join(__dirname, '..')
const publicDir = path.join(__dirname, 'public')
const pagesDir = path.join(__dirname, 'pages', 'public')

for (const script of ['build.cjs', 'mobile/build.cjs']) {
  execFileSync(process.execPath, [path.join(project, script)], { stdio: 'inherit' })
}
for (const output of [publicDir, pagesDir]) {
  fs.mkdirSync(output, { recursive: true })
  fs.copyFileSync(path.join(project, '问前任.html'), path.join(output, 'desktop.html'))
  fs.copyFileSync(path.join(project, '问前任-手机端.html'), path.join(output, 'mobile.html'))
}
fs.copyFileSync(path.join(__dirname, 'pages', 'worker.mjs'), path.join(pagesDir, '_worker.js'))
