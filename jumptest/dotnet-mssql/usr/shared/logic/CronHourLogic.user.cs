
using System;


namespace jumptest
{
   
    public interface ICronHourUserLogic : ICronHourLogic
    {
        // User-defined methods
    }

    public class CronHourUserLogic : CronHourLogic, ICronHourUserLogic
    {
        public CronHourUserLogic()
        {
           
        }
        
    }
}

