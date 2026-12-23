
using System;


namespace jumptest
{
   
    public interface ICronDowUserLogic : ICronDowLogic
    {
        // User-defined methods
    }

    public class CronDowUserLogic : CronDowLogic, ICronDowUserLogic
    {
        public CronDowUserLogic()
        {
           
        }
        
    }
}

