/** Lint rule: a file may hold one short header comment, and specifications that Lean checks. */
import { AST_TOKEN_TYPES, ESLintUtils } from '@typescript-eslint/utils'

const MAX_HEADER_LINES = 6
const SPECIFICATION = /^@ (verify|requires|ensures|invariant|done_with|decreases|type) ?/

export const headerOnlyComments = ESLintUtils.RuleCreator.withoutDocs({
  meta: {
    type: 'problem',
    schema: [],
    defaultOptions: [],
    messages: {
      banned:
        'Comments go stale and cannot be enforced. Put the meaning in a name, a type or a test. If this explains a workaround, fix the cause instead.',
      long: `A module header says what the module holds in at most ${String(MAX_HEADER_LINES)} lines. Longer explanations belong in docs/.`,
    },
  },
  create(context) {
    return {
      Program() {
        const { ast } = context.sourceCode
        const firstTokenLine = ast.tokens.at(0)?.loc.start.line ?? Infinity
        const comments = context.sourceCode
          .getAllComments()
          .filter(({ type, value }) => type !== AST_TOKEN_TYPES.Line || !SPECIFICATION.test(value))
        comments.forEach((comment, index) => {
          const { start, end } = comment.loc
          const isHeader =
            index === 0 && comment.type === AST_TOKEN_TYPES.Block && end.line < firstTokenLine
          if (!isHeader) context.report({ loc: comment.loc, messageId: 'banned' })
          else if (end.line - start.line >= MAX_HEADER_LINES) {
            context.report({ loc: comment.loc, messageId: 'long' })
          }
        })
      },
    }
  },
})
