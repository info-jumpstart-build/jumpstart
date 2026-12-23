
using System;


namespace jumptest
{
   
    public interface ICronDomUserLogic : ICronDomLogic
    {
        // User-defined methods
    }

    public class CronDomUserLogic : CronDomLogic, ICronDomUserLogic
    {
        public CronDomUserLogic()
        {
           
        }
        
    }
}

