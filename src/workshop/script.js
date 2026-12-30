// Parse the author's JS, then build a tiny interpreter from known node kinds.
// No property access, host calls, jumps, loops or dynamically resolved functions.
// All branches (including untaken branches) are checked before installation.
import {parse} from 'acorn'
import {color} from './values.js'

const math={min:Math.min,max:Math.max,abs:Math.abs,floor:Math.floor,round:Math.round,ceil:Math.ceil}
const operators={
  '+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>a/b,'%':(a,b)=>a%b,
  '<':(a,b)=>a<b,'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b,
  '===':(a,b)=>a===b,'!==':(a,b)=>a!==b,'==':(a,b)=>a==b,'!=':(a,b)=>a!=b
}
const globals=['rainy','flooded','seconds','indoors','bridged']
const signatures={
  say:['text'],hint:['text'],win:['text'],glow:['id','color'],dark:['id'],
  beam:['id','id','color'],cut:['id','id'],burst:['id','color'],
  height:['id','part','number'],size:['id','part','number'],spin:['id','part','number'],
  lift:['id','part','number'],paint:['id','part','color'],
  rain:['switch'],flood:['switch'],bridge:['switch'],erupt:['id'],
  boost:['number'],light:['number'],shield:[],bounce:[],enter:[]
}
const fail=reason=>{throw Error(reason)}
const number=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e6?v:fail('数值越界或除数为零')
const checked=v=>typeof v==='boolean'?v:typeof v==='string'?(v.length<=128?v:fail('文本过长')):number(v)
function identifier(n){
  return n.type==='Identifier'?n.name:fail('只能使用变量名和直接函数调用')
}

export function variables(data={}){
  if(!data||Array.isArray(data)||typeof data!=='object'||Object.keys(data).length>20)fail('vars 最多定义 20 个变量')
  for(const [key,v] of Object.entries(data)){
    if(!/^[a-zA-Z][a-zA-Z0-9_]{0,22}$/.test(key)||globals.includes(key)||key in signatures||key in math||['nearby','distance','prototype'].includes(key))
      fail('变量名不可用 '+key.slice(0,24))
    if(typeof v!=='boolean')number(v)
  }
  return {...data}
}

// Effects are appended to a transaction. A division by zero or bad value later
// in the handler rejects both the pending state and all its effects.
export function handler(source,vars,targets){
  if(!source||typeof source!=='string'||source.length>1800)fail('每段事件代码限 1～1800 字符')
  let ast
  try{ast=parse(source,{ecmaVersion:2022})}
  catch(e){fail('事件语法错误 '+e.message.slice(0,85)+' 附近 '+source.slice(Math.max(0,e.pos-22),e.pos+18))}
  let count=0
  const operations=new Set(),references=new Set(),reads=new Set()
  function cost(depth){
    if(++count>380||depth>24)fail('事件代码太复杂')
  }
  function ref(node){
    if(node?.type!=='Literal'||!targets.has(node.value))fail('未知景物 '+String(node?.value??node?.name??'').slice(0,28)+'，请直接写带引号的 id')
    references.add(node.value)
    return node.value
  }
  function expr(n,d){
    cost(d)
    const child=v=>expr(v,d+1)
    switch(n.type){
      case 'Literal':{
        const value=checked(n.value)
        return ()=>value
      }
      case 'Identifier':{
        const key=n.name
        if(globals.includes(key)){reads.add(key);return ctx=>ctx.env[key]}
        if(!Object.hasOwn(vars,key))fail('先在 vars 声明 '+key)
        return ctx=>ctx.vars[key]
      }
      case 'LogicalExpression':{
        const a=child(n.left),b=child(n.right)
        if(n.operator==='&&')return ctx=>a(ctx)&&b(ctx)
        if(n.operator==='||')return ctx=>a(ctx)||b(ctx)
        break
      }
      case 'BinaryExpression':{
        const a=child(n.left),b=child(n.right)
        if(!Object.hasOwn(operators,n.operator))break
        const op=operators[n.operator]
        return ctx=>checked(op(a(ctx),b(ctx)))
      }
      case 'UnaryExpression':{
        const v=child(n.argument)
        if(n.operator==='!')return ctx=>!v(ctx)
        if(n.operator==='-')return ctx=>number(-v(ctx))
        if(n.operator==='+')return ctx=>number(+v(ctx))
        break
      }
      case 'ConditionalExpression':{
        const test=child(n.test),yes=child(n.consequent),no=child(n.alternate)
        return ctx=>test(ctx)?yes(ctx):no(ctx)
      }
      case 'CallExpression':{
        const name=identifier(n.callee),args=n.arguments
        if(['nearby','distance'].includes(name)&&args.length===1){
          const id=ref(args[0])
          reads.add('distance:'+id)
          return ctx=>name==='nearby'?ctx.env.distance(id)<=1.12:ctx.env.distance(id)
        }
        if(!Object.hasOwn(math,name)||args.length!==(['min','max'].includes(name)?2:1))fail('未知表达式函数或参数数量错误 '+name)
        const values=args.map(child)
        return ctx=>number(math[name](...values.map(fn=>number(fn(ctx)))))
      }
    }
    fail('不支持的表达式 '+n.type+' '+(n.operator||''))
  }
  function effect(n,d){
    const name=identifier(n.callee),args=n.arguments
    if(!Object.hasOwn(signatures,name))fail('没有这个世界函数 '+name)
    if(name==='bridge'&&!args.length){
      operations.add('bridge')
      return ctx=>ctx.effects.push(['bridge',!ctx.env.bridged])
    }
    const types=signatures[name]
    if(['burst','glow'].includes(name)&&args.length===1){
      const id=ref(args[0])
      operations.add(name)
      const paint=color(targets.get(id).o.color,'#96ffdc')
      return ctx=>ctx.effects.push([name,id,paint])
    }
    if(types.length!==args.length)fail(name+' 需要 '+types.join(','))
    operations.add(name)
    const params=types.map((type,i)=>{
      const node=args[i]
      if(type==='id'){
        const id=ref(node)
        if(name==='erupt'&&targets.get(id).o.kind!=='volcano')fail(id+' 不是火山')
        if(i&&args[0].value===id)fail('光束的起点和终点不能相同')
        if(i&&targets.get(args[0].value).room!==targets.get(id).room)fail('光束两端需要在同一房间')
        return ()=>id
      }
      if(type==='part'){
        const id=args[0].value,key=node.value,parts=targets.get(id).parts
        if(node.type!=='Literal'||!parts.includes(key))fail(id+' 没有部件 '+String(key).slice(0,18)+'，可用 '+parts.join('/'))
        return ()=>key
      }
      if(type==='color'&&node.type==='Literal'&&!color(node.value))fail('请使用 #rrggbb 颜色')
      const value=expr(node,d+1)
      return ctx=>{
        const v=value(ctx)
        if(type==='number')return number(v)
        if(type==='switch'&&[0,1,true,false].includes(v))return !!v
        if(type==='text'&&typeof v==='string'&&v.trim())return v.trim().slice(0,80)
        if(type==='color'&&color(v))return v
        fail(name+' 的参数 '+(i+1)+' 需要 '+type)
      }
    })
    return ctx=>ctx.effects.push([name,...params.map(fn=>fn(ctx))])
  }
  function statement(n,d=0){
    cost(d)
    switch(n.type){
      case 'EmptyStatement':return ()=>{}
      case 'Program':case 'BlockStatement':{
        const statements=n.body.map(row=>statement(row,d+1))
        return ctx=>{for(const fn of statements)fn(ctx)}
      }
      case 'IfStatement':{
        const test=expr(n.test,d+1),yes=statement(n.consequent,d+1),no=n.alternate&&statement(n.alternate,d+1)
        return ctx=>test(ctx)?yes(ctx):no?.(ctx)
      }
      case 'ExpressionStatement':{
        const v=n.expression
        // JS also allows a comma list or a conditional as a statement.
        // These still reduce to checked statements with no return value.
        const branch=expression=>statement({type:'ExpressionStatement',expression},d+1)
        if(v.type==='SequenceExpression'){
          const list=v.expressions.map(branch)
          return ctx=>{for(const fn of list)fn(ctx)}
        }
        if(v.type==='ConditionalExpression'){
          const test=expr(v.test,d+1),yes=branch(v.consequent),no=branch(v.alternate)
          return ctx=>test(ctx)?yes(ctx):no(ctx)
        }
        if(v.type==='LogicalExpression'&&['&&','||'].includes(v.operator)){
          const test=expr(v.left,d+1),next=branch(v.right)
          return ctx=>{if(!!test(ctx)===(v.operator==='&&'))next(ctx)}
        }
        if(v.type==='CallExpression')return effect(v,d)
        if(v.type!=='AssignmentExpression'&&v.type!=='UpdateExpression')break
        const key=identifier(v.left||v.argument)
        if(!Object.hasOwn(vars,key))fail('请在 vars 声明变量 '+key)
        const fn=v.right?expr(v.right,d+1):()=>1
        if(!['=','+=','-=','*=','/=','%=','++','--'].includes(v.operator))break
        const op=v.operator==='='?(_,x)=>x:operators[v.operator[0]]
        return ctx=>{
          const value=op(ctx.vars[key],fn(ctx))
          ctx.vars[key]=typeof value==='boolean'?value:number(value)
        }
      }
    }
    fail('不支持的脚本语句 '+n.type)
  }
  const execute=statement(ast)
  return {operations,references,reads,run(state,env){
    const ctx={vars:{...state},env,effects:[]}
    execute(ctx)
    return {vars:ctx.vars,effects:ctx.effects}
  }}
}
