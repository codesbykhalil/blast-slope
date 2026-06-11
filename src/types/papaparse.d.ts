declare module "papaparse" {
  export interface ParseError {
    type: string
    code: string
    message: string
    row?: number
  }

  export interface ParseResult<T> {
    data: T[]
    errors: ParseError[]
    meta: {
      fields?: string[]
      delimiter?: string
      linebreak?: string
      aborted?: boolean
      truncated?: boolean
      cursor?: number
    }
  }

  export interface ParseConfig<T> {
    header?: boolean
    skipEmptyLines?: boolean | "greedy"
    dynamicTyping?: boolean
    complete?: (results: ParseResult<T>) => void
    error?: (error: Error) => void
  }

  export function parse<T = unknown>(
    file: File,
    config: ParseConfig<T>
  ): void
}
