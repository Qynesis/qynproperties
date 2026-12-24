import { portalRequest } from '../../../shared/lib/portalApi'

export type Payload=Record<string,unknown>
export type Ticket={id:string;listing:string;contact:string;status:string;start:string;end?:string;guests?:number;total:number;viewing?:boolean;
  docs:{id:string;kind:string}[];history:{status:string;note:string;at:number;role:string}[]}
export type Board={role?:string;name?:string;requests:Ticket[];managed:string[];paused:string[];requirements:Record<string,string[]>;token?:string}

export function service(body: Payload) {
  return portalRequest({ ...body, service: true })
}
