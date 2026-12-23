
using System;


namespace jumptest
{
   
    public interface ICronMonthUserLogic : ICronMonthLogic
    {
        // User-defined methods
    }

    public class CronMonthUserLogic : CronMonthLogic, ICronMonthUserLogic
    {
        public CronMonthUserLogic()
        {
           
        }
        
    }
}

