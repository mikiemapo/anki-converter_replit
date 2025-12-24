declare module 'sql.js' {
  export interface Database {
    run(sql: string, params?: any[]): void;
    exec(sql: string): any[];
    export(): Uint8Array;
    close(): void;
  }
  
  export interface SqlJsStatic {
    Database: new (data?: ArrayLike<number>) => Database;
  }
  
  export default function initSqlJs(config?: any): Promise<SqlJsStatic>;
}
