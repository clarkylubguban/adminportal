import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const source=readFileSync(new URL("../src/main.js",import.meta.url),"utf8");
const code=source.slice(source.indexOf("const shellViewOwners"),source.indexOf("function render() {",source.indexOf("const shellViewOwners")));
class Element {
  constructor(name,...children){
    this.name=name;
    this.childNodes=children;
    children.forEach(c=>c.parentElement=this);
  }
  matches(selector){return selector.split(",").map(s=>s.trim()).includes(this.name);}
  querySelector(selector){
    if(this.matches(selector))return this;
    for(const child of this.childNodes){
      const result=child.querySelector(selector);
      if(result)return result;
    }
  }
  remove(){
    const siblings=this.parentElement.childNodes;
    siblings.splice(siblings.indexOf(this),1);
    this.parentElement=null;
  }
  insertBefore(child,before){
    child.remove();
    this.childNodes.splice(before?this.childNodes.indexOf(before):this.childNodes.length,0,child);
    child.parentElement=this;
  }
  set innerHTML(state){
    const [mode,view="#store-expenses"]=state.split("|");
    const workspace=new Element(".workspace",new Element("header"),new Element(view),new Element("footer"));
    const shell=new Element(".app-shell",new Element("nav"),workspace,new Element("mobile"));
    shell.className=mode;
    this.childNodes=[shell];
    this.content=this;
  }
}
const root=new Element("root");
const draw=vm.runInNewContext(code+"\nupdateAdminShell",{document:{createElement:()=>new Element("template")}});
for (const view of ["#store-expenses","#employee-team",".mvp-overview-page"]) {
  const key="owner:"+view;
  const form=()=>root.querySelector(view);
  assert.equal(draw(root,"open|"+view,key),false);
  const original=form();
  original.margin="46.03";
  for(const state of ["collapsed","open","collapsed"]){
    assert.equal(draw(root,state+"|"+view,key),true);
    assert.equal(form(),original);
    assert.equal(form().margin,"46.03");
    assert.equal(form().parentElement.parentElement.className,state);
    assert.deepEqual(form().parentElement.childNodes.map(x=>x.name),["header",view,"footer"]);
  }
  assert.equal(draw(root,"open|"+view,"second-owner:"+view),false);
  assert.notEqual(form(),original);
  assert.equal(form().margin,undefined);
  assert.equal(draw(root,"open|"+view,null),false);
}
assert.ok(source.includes('if(!keptView && ["Expenses", "OPEX"].includes(currentRoute)'));
assert.ok(source.includes('[viewActor, adminUser.role, currentRoute, location.pathname, location.search]'));
assert.ok(source.includes('const ownerOverview = currentRoute === "Overview" && adminUser?.role === "owner"'));
const router=source.slice(source.indexOf("function getRoutePath()"),source.indexOf("function navigateTo(path)"));
for(const [pathname,search,allowed,expected] of [
  ["/expenses","",true,"/expenses"],["/opex","",true,"/opex"],
  ["/expenses","?budget=1",true,"/opex"],["/opex","",false,"/overview"],
  ["/expenses","?budget=1",false,"/overview"]
]){
  const location={pathname,search};
  assert.equal(vm.runInNewContext(router+";getRoutePath()",{
    window:{location},location,URLSearchParams,legacyOrderDashboardPath:"/legacy",
    defaultRoutePath:"/overview",canViewExpenses:()=>allowed,routes:{"/expenses":"Expenses","/opex":"OPEX"}
  }),expected);
}
console.log("Expenses, employee and Overview redraw/account isolation passed");

