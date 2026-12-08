import type {ComponentPropsWithoutRef} from 'react';

// FIX-ORG-013.5A-V3

type ValueEvent={
 target:{value:string};
 currentTarget:{value:string};
};

type Props=Omit<
 ComponentPropsWithoutRef<'input'>,
 'value'|'onChange'|'defaultValue'
>&{
 value:string;
 onChange:(event:ValueEvent)=>void;
 defaultTime:string;
 label:string;
};

const pad=(n:number)=>String(n).padStart(2,'0');

export default function CampaignScheduleField({
 value,
 onChange,
 defaultTime,
 label,
 disabled,
 readOnly,
 min,
 max,
 style,
 ...props
}:Props){

 const date=value.slice(0,10);

 const time=value.length>=16
  ?value.slice(11,16)
  :defaultTime;

 const hour=time.slice(0,2);
 const minute=time.slice(3,5);

 const fieldStyle={
  display:'block',
  width:'100%',
  minWidth:0,
  boxSizing:'border-box' as const,
  height:46,
  padding:'10px 12px',
  border:'1px solid #d4e0d8',
  borderRadius:9,
  background:'var(--surface,#fff)',
  color:'inherit',
  font:'inherit'
 };

 function update(next:string){

  onChange({
   target:{value:next},
   currentTarget:{value:next}
  });

 }

 function changeDate(next:string){

  update(
   next
    ?next+'T'+(
      value.length>=16
       ?value.slice(11)
       :defaultTime
     )
    :''
  );

 }

 function changeTime(h:string,m:string){

  if(date){
   update(date+'T'+h+':'+m);
  }

 }

 return <span
  role="group"
  aria-label={label}
  style={{
   display:'grid',
   width:'100%',
   gap:10,
   marginTop:8,
   marginBottom:12
  }}
 >

  <input
   {...props}
   type="date"
   step={undefined}
   lang="vi"
   aria-label={label+' - ngày'}
   value={date}
   disabled={disabled}
   readOnly={readOnly}
   min={typeof min==='string'?min.slice(0,10):undefined}
   max={typeof max==='string'?max.slice(0,10):undefined}
   onChange={e=>changeDate(e.target.value)}
   style={{...fieldStyle,...style}}
  />

  <span style={{
   display:'grid',
   gridTemplateColumns:'repeat(2,minmax(0,1fr))',
   gap:10
  }}>

   <select
    aria-label={label+' - giờ'}
    disabled={disabled||readOnly||!date}
    value={hour}
    onChange={e=>changeTime(e.target.value,minute)}
    style={fieldStyle}
   >

    {Array.from({length:24},(_,i)=>

     <option key={i} value={pad(i)}>
      {pad(i)} giờ
     </option>

    )}

   </select>

   <select
    aria-label={label+' - phút'}
    disabled={disabled||readOnly||!date}
    value={minute}
    onChange={e=>changeTime(hour,e.target.value)}
    style={fieldStyle}
   >

    {Array.from({length:60},(_,i)=>

     <option key={i} value={pad(i)}>
      {pad(i)} phút
     </option>

    )}

   </select>

  </span>

 </span>;

}