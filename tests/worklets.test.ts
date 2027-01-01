import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { expect, test } from 'vitest'

/** Wat deze functies krijgen, draait naast de app op de tekendraad. */
const ON_UI = new Set(['useAnimatedStyle', 'useAnimatedProps', 'useDerivedValue', 'useAnimatedReaction', 'useAnimatedScrollHandler', 'useFrameCallback', 'scheduleOnUI', 'onBegin', 'onStart', 'onUpdate', 'onChange', 'onEnd', 'onFinalize'])
const LIBRARY = /reanimated|worklets/

const files = execSync("git ls-files --cached --others --exclude-standard 'apps/*.ts' 'apps/*.tsx' 'packages/*.ts' 'packages/*.tsx'").toString().trim().split('\n')
const sources = files.map((name) => ts.createSourceFile(name, readFileSync(name, 'utf8'), ts.ScriptTarget.Latest, true, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS))

function each(node: ts.Node, see: (n: ts.Node) => void) {
  see(node)
  ts.forEachChild(node, (n) => each(n, see))
}

/** Functies die zelf met 'worklet' beginnen. Op naam, over alle bestanden heen. */
const worklets = new Set<string>()
for (const source of sources)
  each(source, (n) => {
    if (!ts.isArrowFunction(n) && !ts.isFunctionDeclaration(n)) return
    if (!/^\{\s*'worklet'/.test(n.body?.getText() ?? '')) return
    const name = ts.isFunctionDeclaration(n) ? n.name : ts.isVariableDeclaration(n.parent) ? n.parent.name : undefined
    if (name) worklets.add(name.getText())
  })

// Zo'n aanroep gaat in de browser goed, maar op Android loopt de app vast zodra het scherm opent
test('een animatie roept geen gewone functie van de app aan', () => {
  const wrong: string[] = []
  for (const source of sources) {
    const library = new Set<string>()
    each(source, (n) => {
      if (ts.isImportDeclaration(n) && LIBRARY.test(n.moduleSpecifier.getText())) each(n, (i) => void (ts.isImportSpecifier(i) && library.add(i.name.text)))
    })
    each(source, (n) => {
      if (!ts.isCallExpression(n)) return
      const name = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : n.expression.getText()
      if (!ON_UI.has(name) || n.expression.getText().includes('.runOnJS(true)')) return
      for (const arg of n.arguments)
        if (ts.isArrowFunction(arg))
          each(arg.body, (c) => {
            if (!ts.isCallExpression(c) || !ts.isIdentifier(c.expression)) return
            const called = c.expression.text
            if (!library.has(called) && !worklets.has(called)) wrong.push(`${source.fileName}:${source.getLineAndCharacterOfPosition(c.getStart()).line + 1} ${called}`)
          })
    })
  }
  expect(wrong).toEqual([])
})
