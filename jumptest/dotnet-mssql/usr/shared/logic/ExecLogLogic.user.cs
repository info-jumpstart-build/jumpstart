
using System;


namespace jumptest
{
   
    public interface IExecLogUserLogic : IExecLogLogic
    {
        // User-defined methods
    }

    public class ExecLogUserLogic : ExecLogLogic, IExecLogUserLogic
    {
        public ExecLogUserLogic()
        {
           
        }
        
    }
}

